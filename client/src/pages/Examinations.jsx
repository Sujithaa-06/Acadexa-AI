import React, { useState, useEffect } from 'react';
import { fetchAPI } from '../services/api';
import {
  FileCheck, Plus, Building2, BookOpen, Users, Calendar, Clock,
  ChevronDown, ChevronUp, RefreshCw, UserCheck, CheckCircle2, ShieldCheck, Sparkles
} from 'lucide-react';

export const Examinations = () => {
  const [exams, setExams] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedExamId, setExpandedExamId] = useState(null);
  const [allocationsMap, setAllocationsMap] = useState({});
  const [allocLoadingMap, setAllocLoadingMap] = useState({});

  // Form states
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('13:00');
  const [totalStudents, setTotalStudents] = useState(60);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [exRes, deptRes, subRes, roomRes] = await Promise.all([
        fetchAPI('/exams'),
        fetchAPI('/master/departments'),
        fetchAPI('/master/subjects'),
        fetchAPI('/master/classrooms'),
      ]);

      if (exRes.success) setExams(exRes.data);
      if (deptRes.success) {
        setDepartments(deptRes.data);
        if (deptRes.data.length > 0 && !selectedDept) {
          setSelectedDept(deptRes.data[0]._id);
        }
      }
      if (subRes.success) {
        setSubjects(subRes.data);
        if (subRes.data.length > 0 && !selectedSubject) {
          setSelectedSubject(subRes.data[0]._id);
        }
      }
      if (roomRes.success) setClassrooms(roomRes.data);
    } catch (err) {
      console.error('Failed to load examination master data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadAllocationsForExam = async (examId) => {
    setAllocLoadingMap((prev) => ({ ...prev, [examId]: true }));
    try {
      const res = await fetchAPI(`/exams/${examId}/allocations`);
      if (res.success) {
        setAllocationsMap((prev) => ({ ...prev, [examId]: res.data }));
      }
    } catch (err) {
      console.error('Failed to load room allocations:', err);
    } finally {
      setAllocLoadingMap((prev) => ({ ...prev, [examId]: false }));
    }
  };

  const handleToggleExpand = (examId) => {
    if (expandedExamId === examId) {
      setExpandedExamId(null);
    } else {
      setExpandedExamId(examId);
      if (!allocationsMap[examId]) {
        loadAllocationsForExam(examId);
      }
    }
  };

  const handleReallocate = async (examId) => {
    setAllocLoadingMap((prev) => ({ ...prev, [examId]: true }));
    try {
      const res = await fetchAPI(`/exams/${examId}/auto-allocate`, { method: 'POST' });
      if (res.success) {
        setAllocationsMap((prev) => ({ ...prev, [examId]: res.data }));
        alert('Exam rooms and faculty invigilators automatically re-allocated successfully!');
      }
    } catch (err) {
      alert(err.message || 'Failed to re-allocate rooms');
    } finally {
      setAllocLoadingMap((prev) => ({ ...prev, [examId]: false }));
    }
  };

  const handleCreateExam = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payloadDept = selectedDept || (departments[0] ? departments[0]._id : undefined);
      const payloadSub = selectedSubject || (subjects[0] ? subjects[0]._id : undefined);

      const res = await fetchAPI('/exams', {
        method: 'POST',
        body: {
          name,
          date,
          startTime,
          endTime,
          totalStudents: Number(totalStudents) || 60,
          department: payloadDept,
          subject: payloadSub,
        },
      });

      if (res.success) {
        alert('Examination scheduled cleanly! Exam rooms & invigilators have been automatically allocated.');
        setName('');
        setDate('');
        setTotalStudents(60);
        await loadData();
        if (res.data?._id) {
          setExpandedExamId(res.data._id);
          loadAllocationsForExam(res.data._id);
        }
      }
    } catch (err) {
      alert(err.message || 'Failed to schedule exam');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A] tracking-tight flex items-center gap-2">
          <FileCheck className="w-5 h-5 text-[#F59E0B]" /> Examination Operations & Automated Seating Allocation
        </h2>
        <p className="text-xs text-[#64748B] mt-0.5 font-medium">
          Schedule examinations with automated room capacity allocation, seating density management, and invigilator assignment.
        </p>
      </div>

      {/* Schedule Exam Form */}
      <div className="saas-card p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#4F46E5]" /> Schedule New Examination
          </h3>
          <span className="text-xs text-[#64748B] font-medium">Auto-allocates available exam halls & invigilators upon saving</span>
        </div>

        <form onSubmit={handleCreateExam} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">Examination Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Mid-Sem DBMS Exam Fall 2026"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">Department</label>
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              >
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">Subject / Course</label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              >
                {subjects.map((s) => (
                  <option key={s._id} value={s._id}>{s.name} ({s.code})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">Exam Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">Start Time</label>
                <input
                  type="text"
                  required
                  placeholder="10:00"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">End Time</label>
                <input
                  type="text"
                  required
                  placeholder="13:00"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">Enrolled Students Count</label>
              <input
                type="number"
                required
                min="1"
                value={totalStudents}
                onChange={(e) => setTotalStudents(Number(e.target.value))}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-500/20 flex items-center gap-2 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" /> {submitting ? 'Scheduling & Allocating Seating...' : 'Save & Auto-Allocate Exam Rooms'}
            </button>
          </div>
        </form>
      </div>

      {/* Exam List */}
      <div className="saas-card p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <h3 className="text-sm font-bold text-[#0F172A]">Scheduled Examination Roster</h3>
          <span className="text-xs text-[#64748B] font-medium">Click "View Room Allocations & Invigilators" to see allocated halls</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#64748B] text-xs font-medium">Loading examination schedule...</div>
        ) : exams.length === 0 ? (
          <div className="p-8 text-center text-[#64748B] text-xs font-medium">No examinations scheduled yet. Schedule one above!</div>
        ) : (
          <div className="space-y-4">
            {exams.map((ex) => {
              const isExpanded = expandedExamId === ex._id;
              const allocations = allocationsMap[ex._id] || [];
              const allocLoading = allocLoadingMap[ex._id];

              return (
                <div key={ex._id} className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] overflow-hidden transition shadow-2xs">
                  {/* Exam Row Header */}
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border-b border-[#E2E8F0]">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-[#0F172A]">{ex.name}</h4>
                        <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-50 text-[#F59E0B] border border-amber-200 uppercase">
                          {ex.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
                        <span className="flex items-center gap-1 text-[#4F46E5] font-semibold">
                          <BookOpen className="w-3.5 h-3.5" /> {ex.subject?.name || 'DBMS'} ({ex.subject?.code || 'CS501'})
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1 font-mono">
                          <Calendar className="w-3.5 h-3.5" /> {new Date(ex.date).toLocaleDateString()}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1 font-mono">
                          <Clock className="w-3.5 h-3.5" /> {ex.startTime} - {ex.endTime}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs font-extrabold text-[#10B981] bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
                        {ex.totalStudents} Enrolled Students
                      </span>

                      <button
                        type="button"
                        onClick={() => handleToggleExpand(ex._id)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-xs font-bold text-[#0F172A] flex items-center gap-1.5 transition"
                      >
                        {isExpanded ? (
                          <>
                            <span>Hide Room Allocation</span>
                            <ChevronUp className="w-4 h-4 text-[#64748B]" />
                          </>
                        ) : (
                          <>
                            <span>View Room Allocations & Invigilators</span>
                            <ChevronDown className="w-4 h-4 text-[#64748B]" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Allocation Panel */}
                  {isExpanded && (
                    <div className="p-5 bg-[#F8FAFC] space-y-4">
                      <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-[#4F46E5]" />
                          <h5 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                            Automatically Allocated Exam Halls & Seating Arrangement
                          </h5>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleReallocate(ex._id)}
                          disabled={allocLoading}
                          className="px-3 py-1 rounded-lg bg-white border border-[#E2E8F0] hover:bg-indigo-50 text-[#4F46E5] text-xs font-bold flex items-center gap-1.5 transition shadow-2xs"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${allocLoading ? 'animate-spin' : ''}`} />
                          <span>Re-calculate Auto Seating</span>
                        </button>
                      </div>

                      {allocLoading ? (
                        <div className="p-6 text-center text-[#64748B] text-xs font-medium">Calculating room allocations & invigilator availability...</div>
                      ) : allocations.length === 0 ? (
                        <div className="p-6 text-center text-[#64748B] text-xs font-medium">
                          No room allocations found. Click "Re-calculate Auto Seating" above to automatically generate hall seating!
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                          {allocations.map((alloc) => {
                            const roomNum = alloc.classroom?.roomNumber || 'ROOM-101';
                            const capacity = alloc.classroom?.capacity || 60;
                            const count = alloc.allocatedStudentsCount || 30;
                            const percent = Math.round((count / capacity) * 100);
                            const invigName = alloc.invigilator?.user?.name || alloc.invigilator?.employeeId || 'Assigned Invigilator';

                            return (
                              <div key={alloc._id} className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3 shadow-2xs">
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-xs text-[#0F172A] flex items-center gap-1.5">
                                    <Building2 className="w-4 h-4 text-[#4F46E5]" /> {roomNum}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#10B981] border border-emerald-200 text-[10px] font-mono font-bold">
                                    {count} Students
                                  </span>
                                </div>

                                <div className="space-y-1">
                                  <div className="flex justify-between text-[11px] text-[#64748B] font-medium">
                                    <span>Seating Density:</span>
                                    <span className="font-bold text-[#0F172A]">{count} / {capacity} Seats ({percent}%)</span>
                                  </div>
                                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                    <div
                                      className="bg-[#4F46E5] h-full rounded-full transition-all duration-300"
                                      style={{ width: `${Math.min(100, percent)}%` }}
                                    ></div>
                                  </div>
                                </div>

                                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-xs">
                                  <span className="text-[#64748B] font-medium flex items-center gap-1">
                                    <UserCheck className="w-3.5 h-3.5 text-[#7C3AED]" /> Invigilator:
                                  </span>
                                  <span className="font-bold text-[#0F172A] truncate max-w-[130px]">{invigName}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
