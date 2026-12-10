const Timetable = require('../models/Timetable');
const TimetableEntry = require('../models/TimetableEntry');
const Subject = require('../models/Subject');
const Section = require('../models/Section');
const Faculty = require('../models/Faculty');
const Classroom = require('../models/Classroom');
const Laboratory = require('../models/Laboratory');
const { detectConflicts } = require('./conflictDetector');

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const TIME_SLOTS = [
  { startTime: '09:00', endTime: '10:00' },
  { startTime: '10:00', endTime: '11:00' },
  { startTime: '11:15', endTime: '12:15' },
  { startTime: '12:15', endTime: '13:15' },
  { startTime: '14:00', endTime: '15:00' },
  { startTime: '15:00', endTime: '16:00' },
];

/**
 * Constraint-based Timetable Generator Engine
 * Guarantees zero hard room/faculty/section double-bookings.
 */
const generateTimetableForDepartment = async ({
  departmentId,
  semester,
  academicYear = '2025-2026',
  createdBy,
  subjectMappings = [],
  facultyIds = [],
}) => {
  // 1. Resolve Subjects
  let subjectItems = [];

  if (subjectMappings && subjectMappings.length > 0) {
    for (const sm of subjectMappings) {
      let subDoc = null;
      if (sm.subjectId) {
        subDoc = await Subject.findById(sm.subjectId);
      }
      if (!subDoc && sm.name) {
        const code = sm.code || sm.name.substring(0, 6).replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        subDoc = await Subject.findOne({ department: departmentId, name: sm.name });
        if (!subDoc) {
          subDoc = await Subject.create({
            code: `${code}_${Date.now().toString().slice(-4)}`,
            name: sm.name,
            department: departmentId,
            semester,
            credits: sm.credits || 3,
            weeklyPeriods: Number(sm.weeklyPeriods) || 3,
            requiresLab: Boolean(sm.requiresLab),
          });
        }
      }
      if (subDoc) {
        subjectItems.push({
          subject: subDoc,
          assignedFacultyId: sm.facultyId || null,
          weeklyPeriods: Number(sm.weeklyPeriods) || subDoc.weeklyPeriods || 3,
          requiresLab: sm.requiresLab !== undefined ? Boolean(sm.requiresLab) : subDoc.requiresLab,
        });
      }
    }
  } else {
    const dbSubjects = await Subject.find({ department: departmentId, semester });
    subjectItems = dbSubjects.map((s) => ({
      subject: s,
      assignedFacultyId: null,
      weeklyPeriods: s.weeklyPeriods || 3,
      requiresLab: s.requiresLab,
    }));
  }

  // 2. Resolve Sections (Filter out test orphans)
  let sections = await Section.find({ department: departmentId, semester });
  sections = sections.filter((s) => s.name !== 'A');
  if (sections.length === 0) {
    const defaultSec = await Section.create({
      name: 'CSE-A',
      department: departmentId,
      semester,
      studentCount: 60,
    });
    sections = [defaultSec];
  }

  // 3. Resolve Faculty
  let faculties = [];
  if (facultyIds && facultyIds.length > 0) {
    faculties = await Faculty.find({ _id: { $in: facultyIds } }).populate('user');
  }
  if (faculties.length === 0) {
    faculties = await Faculty.find({ department: departmentId }).populate('user');
  }

  if (subjectItems.length === 0) {
    throw new Error('No subjects found or specified for this department and semester.');
  }
  if (faculties.length === 0) {
    throw new Error('No faculty found for this department.');
  }

  // 4. Resolve Classrooms and Laboratories
  let classrooms = await Classroom.find({ isLab: false });
  if (classrooms.length === 0) {
    classrooms = await Classroom.find({ capacity: { $gte: 30 } });
  }
  if (classrooms.length === 0) {
    const defRoom1 = await Classroom.create({ roomNumber: 'ROOM-101', building: 'Main Block', capacity: 65 });
    const defRoom2 = await Classroom.create({ roomNumber: 'ROOM-102', building: 'Main Block', capacity: 65 });
    classrooms = [defRoom1, defRoom2];
  }

  let labs = await Laboratory.find({ department: departmentId });
  if (labs.length === 0) {
    labs = await Laboratory.find();
  }
  if (labs.length === 0) {
    const defLab1 = await Laboratory.create({ name: 'Central Computing Lab', roomNumber: 'LAB-CSE-01', department: departmentId, capacity: 40 });
    labs = [defLab1];
  }

  // 5. Deactivate old active timetables for this department & semester
  await Timetable.updateMany({ department: departmentId, semester, status: 'ACTIVE' }, { status: 'ARCHIVED' });

  const timetable = await Timetable.create({
    name: `Academic Schedule - Sem ${semester} (${academicYear})`,
    academicYear,
    semester,
    department: departmentId,
    status: 'ACTIVE',
    createdBy,
  });

  const generatedEntries = [];
  const occupiedFacultySlots = new Set(); // key: facId_day_slot
  const occupiedRoomSlots = new Set();    // key: roomId_day_slot
  const occupiedSectionSlots = new Set(); // key: secId_day_slot

  // Assign fixed home classroom to each section to avoid unnecessary room hopping
  const sectionClassroomMap = new Map();
  sections.forEach((sec, idx) => {
    const room = classrooms[idx % classrooms.length];
    sectionClassroomMap.set(sec._id.toString(), room);
  });

  // Assign faculty rotation index
  let globalFacIdx = 0;

  for (let secIdx = 0; secIdx < sections.length; secIdx++) {
    const section = sections[secIdx];
    const preferredRoom = sectionClassroomMap.get(section._id.toString()) || classrooms[0];

    for (let subIdx = 0; subIdx < subjectItems.length; subIdx++) {
      const item = subjectItems[subIdx];
      const subject = item.subject;
      const periodsNeeded = item.weeklyPeriods;
      let periodsAssigned = 0;

      // Iterate across days & slots to place this subject evenly
      for (const day of DAYS) {
        if (periodsAssigned >= periodsNeeded) break;

        for (const slot of TIME_SLOTS) {
          if (periodsAssigned >= periodsNeeded) break;

          const slotKey = `${day}_${slot.startTime}_${slot.endTime}`;
          const secKey = `${section._id}_${slotKey}`;

          // If section already has a class in this slot, skip
          if (occupiedSectionSlots.has(secKey)) continue;

          // 1. Resolve Available Faculty
          let assignedFac = null;
          if (item.assignedFacultyId) {
            const explicitFac = faculties.find((f) => f._id.toString() === item.assignedFacultyId.toString());
            if (explicitFac) {
              const facKey = `${explicitFac._id}_${slotKey}`;
              if (!occupiedFacultySlots.has(facKey)) {
                assignedFac = explicitFac;
              }
            }
          }

          if (!assignedFac) {
            // Find any available faculty in this slot
            for (let i = 0; i < faculties.length; i++) {
              const cand = faculties[(globalFacIdx + i) % faculties.length];
              const facKey = `${cand._id}_${slotKey}`;
              if (!occupiedFacultySlots.has(facKey)) {
                assignedFac = cand;
                globalFacIdx = (globalFacIdx + i + 1) % faculties.length;
                break;
              }
            }
          }

          if (!assignedFac) continue; // No faculty free at this slot -> try next slot

          // 2. Resolve Available Room
          let assignedRoom = null;
          let assignedLab = null;

          if (item.requiresLab) {
            // Find an unoccupied lab
            for (const lab of labs) {
              const lKey = `${lab._id}_${slotKey}`;
              if (!occupiedRoomSlots.has(lKey)) {
                assignedLab = lab;
                break;
              }
            }
            if (!assignedLab) continue; // No lab free at this slot -> try next slot
          } else {
            // Try section's preferred classroom first
            const prefKey = `${preferredRoom._id}_${slotKey}`;
            if (!occupiedRoomSlots.has(prefKey)) {
              assignedRoom = preferredRoom;
            } else {
              // Try any other free classroom
              for (const room of classrooms) {
                const rKey = `${room._id}_${slotKey}`;
                if (!occupiedRoomSlots.has(rKey)) {
                  assignedRoom = room;
                  break;
                }
              }
            }
            if (!assignedRoom) continue; // No classroom free at this slot -> try next slot
          }

          // Both Faculty AND Room are confirmed FREE: Mark slots occupied
          occupiedSectionSlots.add(secKey);
          occupiedFacultySlots.add(`${assignedFac._id}_${slotKey}`);
          if (assignedRoom) occupiedRoomSlots.add(`${assignedRoom._id}_${slotKey}`);
          if (assignedLab) occupiedRoomSlots.add(`${assignedLab._id}_${slotKey}`);

          const entry = new TimetableEntry({
            timetable: timetable._id,
            dayOfWeek: day,
            startTime: slot.startTime,
            endTime: slot.endTime,
            subject: subject._id,
            faculty: assignedFac._id,
            section: section._id,
            classroom: assignedRoom ? assignedRoom._id : null,
            laboratory: assignedLab ? assignedLab._id : null,
            isLabSession: item.requiresLab,
          });

          await entry.save();
          generatedEntries.push(entry);
          periodsAssigned++;
        }
      }
    }
  }

  // Detect conflicts on final generated schedule
  const conflicts = await detectConflicts(timetable._id);

  return {
    timetable,
    entriesCount: generatedEntries.length,
    conflicts,
  };
};

module.exports = { generateTimetableForDepartment, DAYS, TIME_SLOTS };
