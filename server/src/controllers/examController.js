const Examination = require('../models/Examination');
const ExamRoomAllocation = require('../models/ExamRoomAllocation');
const Classroom = require('../models/Classroom');
const Department = require('../models/Department');
const Subject = require('../models/Subject');
const Faculty = require('../models/Faculty');
const { sendSuccess, sendError } = require('../utils/response');
const { logAudit } = require('../middleware/audit');

const getExams = async (req, res) => {
  try {
    const exams = await Examination.find()
      .populate('subject department')
      .sort({ date: 1 });
    return sendSuccess(res, exams);
  } catch (error) {
    return sendError(res, error.message);
  }
};

const autoAllocateRoomsForExam = async (exam) => {
  // Clear any existing allocations for this exam
  await ExamRoomAllocation.deleteMany({ examination: exam._id });

  const classrooms = await Classroom.find().sort({ capacity: -1 });
  const faculty = await Faculty.find().populate('user');

  let remainingStudents = exam.totalStudents || 60;
  let roomIdx = 0;
  let facIdx = 0;

  const createdAllocations = [];

  while (remainingStudents > 0 && roomIdx < classrooms.length) {
    const room = classrooms[roomIdx];
    const capacityLimit = Math.min(room.capacity, 60);
    const countToAllocate = Math.min(remainingStudents, capacityLimit);
    const invig = faculty[facIdx % Math.max(1, faculty.length)];

    const alloc = await ExamRoomAllocation.create({
      examination: exam._id,
      classroom: room._id,
      allocatedStudentsCount: countToAllocate > 0 ? countToAllocate : remainingStudents,
      invigilator: invig ? invig._id : null,
    });

    createdAllocations.push(alloc);
    remainingStudents -= (countToAllocate > 0 ? countToAllocate : remainingStudents);
    roomIdx++;
    facIdx++;
  }

  return createdAllocations;
};

const createExam = async (req, res) => {
  try {
    let { name, date, startTime, endTime, totalStudents, department, subject } = req.body;

    // Auto-resolve department fallback if missing
    if (!department) {
      const defaultDept = await Department.findOne();
      if (defaultDept) department = defaultDept._id;
    }

    // Auto-resolve subject fallback if missing
    if (!subject) {
      const defaultSub = await Subject.findOne();
      if (defaultSub) subject = defaultSub._id;
    }

    const exam = await Examination.create({
      name,
      date,
      startTime: startTime || '10:00',
      endTime: endTime || '13:00',
      totalStudents: Number(totalStudents) || 60,
      department,
      subject,
      status: 'SCHEDULED',
    });

    // Auto-allocate exam rooms and invigilators
    await autoAllocateRoomsForExam(exam);

    await logAudit(req, 'EXAM_CREATE', 'EXAMINATION', exam._id.toString(), `Created exam '${exam.name}' with automatic room seating and invigilator allocation.`);

    const populatedExam = await Examination.findById(exam._id).populate('subject department');
    return sendSuccess(res, populatedExam, 'Examination scheduled and rooms automatically allocated!', 201);
  } catch (error) {
    return sendError(res, error.message);
  }
};

const triggerAutoAllocation = async (req, res) => {
  try {
    const exam = await Examination.findById(req.params.examId);
    if (!exam) return sendError(res, 'Examination not found', 404);

    const allocations = await autoAllocateRoomsForExam(exam);
    const populated = await ExamRoomAllocation.find({ examination: exam._id })
      .populate('classroom')
      .populate({ path: 'invigilator', populate: { path: 'user' } });

    return sendSuccess(res, populated, `Successfully auto-allocated ${allocations.length} exam rooms & seating.`);
  } catch (error) {
    return sendError(res, error.message);
  }
};

const getAllocations = async (req, res) => {
  try {
    let allocations = await ExamRoomAllocation.find({ examination: req.params.examId })
      .populate('classroom')
      .populate({ path: 'invigilator', populate: { path: 'user' } });

    // Auto-allocate on the fly if no allocations exist yet
    if (allocations.length === 0) {
      const exam = await Examination.findById(req.params.examId);
      if (exam) {
        await autoAllocateRoomsForExam(exam);
        allocations = await ExamRoomAllocation.find({ examination: req.params.examId })
          .populate('classroom')
          .populate({ path: 'invigilator', populate: { path: 'user' } });
      }
    }

    return sendSuccess(res, allocations);
  } catch (error) {
    return sendError(res, error.message);
  }
};

const allocateRoom = async (req, res) => {
  try {
    const { examination, classroom, allocatedStudentsCount, invigilator } = req.body;

    const room = await Classroom.findById(classroom);
    if (!room) return sendError(res, 'Classroom not found', 404);

    if (allocatedStudentsCount > room.capacity) {
      return sendError(res, `Allocated count (${allocatedStudentsCount}) exceeds room capacity (${room.capacity})`, 400);
    }

    const allocation = await ExamRoomAllocation.create({
      examination,
      classroom,
      allocatedStudentsCount,
      invigilator: invigilator || null,
    });

    await logAudit(req, 'EXAM_ROOM_ALLOCATE', 'EXAM_ALLOCATION', allocation._id.toString(), `Allocated room ${room.roomNumber} for exam.`);

    return sendSuccess(res, allocation, 'Exam room allocated successfully', 201);
  } catch (error) {
    return sendError(res, error.message);
  }
};

module.exports = {
  getExams,
  createExam,
  getAllocations,
  allocateRoom,
  triggerAutoAllocation,
};
