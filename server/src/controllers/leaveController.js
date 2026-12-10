const LeaveRequest = require('../models/LeaveRequest');
const Faculty = require('../models/Faculty');
const TimetableEntry = require('../models/TimetableEntry');
const Timetable = require('../models/Timetable');
const Recommendation = require('../models/Recommendation');
const { generateLeaveSubstitutionRecommendation } = require('../services/recommendationService');
const { sendClassChangeNotification } = require('../services/emailService');
const { sendClassChangeSMS } = require('../services/smsService');
const { sendSuccess, sendError } = require('../utils/response');
const { logAudit } = require('../middleware/audit');

/* ------------------------------------------------------------------ */
/*  Apply for Leave  (Faculty)                                          */
/* ------------------------------------------------------------------ */
const applyLeave = async (req, res) => {
  try {
    const { startDate, endDate, reason } = req.body;

    if (!startDate || !endDate || !reason) {
      return sendError(res, 'startDate, endDate and reason are required', 400);
    }

    const faculty = await Faculty.findOne({ user: req.user._id });
    if (!faculty) return sendError(res, 'Faculty profile not found for this user', 404);

    // Check for overlapping pending leave
    const existing = await LeaveRequest.findOne({
      faculty: faculty._id,
      status: 'PENDING',
      startDate: { $lte: new Date(endDate) },
      endDate: { $gte: new Date(startDate) },
    });
    if (existing) {
      return sendError(res, 'You already have a pending leave request overlapping this period.', 409);
    }

    const { recommendation, affectedEntriesCount } = await generateLeaveSubstitutionRecommendation(
      faculty._id, startDate, endDate
    );

    const leave = await LeaveRequest.create({
      faculty: faculty._id,
      startDate,
      endDate,
      reason,
      status: 'PENDING',
      aiRecommendation: recommendation._id,
    });

    await logAudit(
      req, 'LEAVE_APPLY', 'LEAVE', leave._id.toString(),
      `Faculty submitted leave from ${startDate} to ${endDate}. ${affectedEntriesCount} classes affected.`
    );

    return sendSuccess(res,
      { leave, recommendation },
      `Leave request submitted. ${affectedEntriesCount} class(es) affected. AI substitution recommendation generated.`,
      201
    );
  } catch (error) {
    console.error('[applyLeave] Error:', error);
    return sendError(res, error.message);
  }
};

/* ------------------------------------------------------------------ */
/*  Get Leave Requests  (HOD / Admin / Faculty self)                   */
/* ------------------------------------------------------------------ */
const getLeaves = async (req, res) => {
  try {
    let query = {};

    if (req.user.role === 'FACULTY') {
      const faculty = await Faculty.findOne({ user: req.user._id });
      if (faculty) query.faculty = faculty._id;
    } else if (req.user.role === 'HOD' && req.user.department) {
      const deptFaculties = await Faculty.find({ department: req.user.department._id });
      query.faculty = { $in: deptFaculties.map((f) => f._id) };
    }

    const leaves = await LeaveRequest.find(query)
      .populate({ path: 'faculty', populate: { path: 'user department', select: 'name email code' } })
      .populate({ path: 'substituteFaculty', populate: { path: 'user', select: 'name email phone' } })
      .populate('aiRecommendation')
      .populate({ path: 'reviewedBy', select: 'name role' })
      .sort({ createdAt: -1 });

    return sendSuccess(res, leaves);
  } catch (error) {
    console.error('[getLeaves] Error:', error);
    return sendError(res, error.message);
  }
};

/* ------------------------------------------------------------------ */
/*  Review (Approve / Reject) Leave  (HOD / Admin)                     */
/* ------------------------------------------------------------------ */
const reviewLeave = async (req, res) => {
  try {
    const { status, substituteFacultyId, reviewComments } = req.body;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return sendError(res, 'status must be APPROVED or REJECTED', 400);
    }

    const leave = await LeaveRequest.findById(req.params.id)
      .populate({ path: 'faculty', populate: { path: 'user department' } });

    if (!leave) return sendError(res, 'Leave request not found', 404);
    if (leave.status !== 'PENDING') {
      return sendError(res, `This leave has already been ${leave.status.toLowerCase()}.`, 409);
    }

    // HOD scope check
    if (req.user.role === 'HOD') {
      const userDeptId    = req.user.department?._id?.toString() || req.user.department?.toString();
      const facultyDeptId = leave.faculty?.department?._id?.toString() || leave.faculty?.department?.toString();
      if (facultyDeptId !== userDeptId) {
        return sendError(res, 'Forbidden: You can only review leave requests for faculty in your department.', 403);
      }
    }

    leave.status         = status;
    leave.reviewComments = reviewComments || '';
    leave.reviewedBy     = req.user._id;
    if (substituteFacultyId) leave.substituteFaculty = substituteFacultyId;

    let emailResult  = null;
    let smsResult    = null;
    let affectedCount = 0;

    if (status === 'APPROVED') {
      // Get all ACTIVE timetable IDs
      const activeTimetables   = await Timetable.find({ status: 'ACTIVE' }).select('_id');
      const activeTimetableIds = activeTimetables.map((t) => t._id);

      // Entries for the absent faculty
      const affectedEntries = await TimetableEntry.find({
        faculty  : leave.faculty._id,
        timetable: { $in: activeTimetableIds },
      }).populate('subject section classroom laboratory');

      affectedCount = affectedEntries.length;

      if (substituteFacultyId && affectedCount > 0) {
        // Reassign to substitute
        await TimetableEntry.updateMany(
          { faculty: leave.faculty._id, timetable: { $in: activeTimetableIds } },
          { $set: { faculty: substituteFacultyId } }
        );
        console.log(`[reviewLeave] Reassigned ${affectedCount} entries to substitute ${substituteFacultyId}`);

        const substituteFaculty = await Faculty.findById(substituteFacultyId)
          .populate({ path: 'user', select: 'name email phone' });

        if (substituteFaculty && substituteFaculty.user) {
          const absentFacultyName = leave.faculty?.user?.name || 'A faculty member';

          const classesList = affectedEntries.map((entry) => ({
            dayOfWeek : entry.dayOfWeek || '',
            startTime : entry.startTime || '',
            endTime   : entry.endTime   || '',
            subject   : entry.subject?.name  || entry.subject?.code || 'Unknown Subject',
            section   : entry.section?.name  || 'Unknown Section',
            room      : entry.classroom?.roomNumber || (entry.laboratory ? entry.laboratory.roomNumber || 'Lab' : 'TBD'),
          }));

          // Email notification
          if (substituteFaculty.user.email) {
            console.log(`[reviewLeave] Sending email to ${substituteFaculty.user.email}`);
            emailResult = await sendClassChangeNotification(
              substituteFaculty.user.email,
              substituteFaculty.user.name,
              {
                absentFacultyName,
                startDate      : leave.startDate,
                endDate        : leave.endDate,
                classes        : classesList,
                reviewComments : reviewComments || '',
              }
            );
          }

          // SMS notification
          const phone = substituteFaculty.user.phone;
          if (phone) {
            const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
            console.log(`[reviewLeave] Sending SMS to ${phone}`);
            smsResult = await sendClassChangeSMS(
              phone,
              substituteFaculty.user.name,
              absentFacultyName,
              fmt(leave.startDate),
              fmt(leave.endDate),
              affectedCount
            );
          } else {
            console.log(`[reviewLeave] No phone registered for substitute — SMS skipped.`);
          }
        }
      }

      // Update AI recommendation status
      if (leave.aiRecommendation) {
        await Recommendation.findByIdAndUpdate(leave.aiRecommendation, { status: 'IMPLEMENTED' });
      }
    } else {
      // REJECTED
      if (leave.aiRecommendation) {
        await Recommendation.findByIdAndUpdate(leave.aiRecommendation, { status: 'REJECTED' });
      }
    }

    await leave.save();

    await logAudit(
      req, 'LEAVE_REVIEW', 'LEAVE', leave._id.toString(),
      `Leave ${status}. Substitute: ${substituteFacultyId || 'none'}. ${affectedCount} entries affected.`
    );

    const emailNote = emailResult?.delivered
      ? ' Email delivered to substitute.'
      : emailResult
        ? ' Email logged (no SMTP configured).'
        : '';

    const smsNote = smsResult?.delivered
      ? ' SMS sent to substitute.'
      : smsResult
        ? ' SMS logged (no Fast2SMS key configured).'
        : '';

    return sendSuccess(
      res,
      { leave, emailResult, smsResult },
      `Leave request ${status.toLowerCase()} successfully. ${affectedCount} class(es) affected.${emailNote}${smsNote}`
    );
  } catch (error) {
    console.error('[reviewLeave] Error:', error);
    return sendError(res, error.message);
  }
};

module.exports = { applyLeave, getLeaves, reviewLeave };
