import React, { useState, useEffect } from 'react';
import { fetchAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Calendar, Play, AlertTriangle, Filter, Plus, X,
  BookOpen, Users, Building2, CheckCircle2, Trash2
} from 'lucide-react';

/* ─────────────────────────────────────────────
   GENERATE TIMETABLE MODAL WITH FACULTY DROPDOWN
───────────────────────────────────────────── */
const GenerateModal = ({ onClose, onGenerated, departments, initialDept, initialSem }) => {
  const [department, setDepartment] = useState(initialDept || departments[0]?._id || '');
  const [semester, setSemester] = useState(initialSem || 5);
  const [academicYear, setAcademicYear] = useState('2025-2026');

  const [facultyList, setFacultyList] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  // Load faculty & existing subjects for selected department & semester
  const loadDeptMasterData = async () => {
    if (!department) return;
    setLoadingData(true);
    setError('');
    try {
      // 1. Fetch faculty
      const facRes = await fetchAPI(`/master/faculty?department=${department}`);
      const facs = facRes.success ? facRes.data : [];
      setFacultyList(facs);

      // 2. Fetch subjects
      const subRes = await fetchAPI(`/master/subjects?department=${department}&semester=${semester}`);
      const subs = subRes.success ? subRes.data : [];

      if (subs.length > 0) {
        setSubjects(
          subs.map((s, idx) => ({
            subjectId: s._id,
            name: s.name,
            code: s.code,
            weeklyPeriods: s.weeklyPeriods || 4,
            requiresLab: s.requiresLab || false,
            facultyId: facs[idx % Math.max(1, facs.length)]?._id || '',
          }))
        );
      } else {
        // Provide standard template subjects if none exist yet
        setSubjects([
          { name: 'Core Subject 1', code: 'CS501', weeklyPeriods: 4, requiresLab: false, facultyId: facs[0]?._id || '' },
          { name: 'Core Subject 2', code: 'CS502', weeklyPeriods: 4, requiresLab: false, facultyId: facs[1 % Math.max(1, facs.length)]?._id || '' },
          { name: 'Core Subject 3', code: 'CS503', weeklyPeriods: 3, requiresLab: false, facultyId: facs[2 % Math.max(1, facs.length)]?._id || '' },
          { name: 'Practical Laboratory', code: 'CS504L', weeklyPeriods: 3, requiresLab: true, facultyId: facs[0]?._id || '' },
        ]);
      }
    } catch (err) {
      console.error('Failed to load department master data:', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadDeptMasterData();
  }, [department, semester]);

  const updateSubject = (idx, field, val) => {
    const updated = [...subjects];
    updated[idx] = { ...updated[idx], [field]: val };
    setSubjects(updated);
  };

  const addSubjectRow = () => {
    setSubjects([
      ...subjects,
      {
        name: '',
        code: '',
        weeklyPeriods: 3,
        requiresLab: false,
        facultyId: facultyList[0]?._id || '',
      },
    ]);
  };

  const removeSubjectRow = (idx) => {
    if (subjects.length <= 1) return;
    setSubjects(subjects.filter((_, i) => i !== idx));
  };

  const handleGenerate = async () => {
    const valid = subjects.filter((s) => s.name && s.name.trim());
    if (valid.length === 0) {
      setError('Please add at least one subject with a name.');
      return;
    }
    setGenerating(true);
    setError('');

    try {
      const res = await fetchAPI('/timetable/generate', {
        method: 'POST',
        body: {
          department,
          semester: Number(semester),
          academicYear,
          subjectMappings: valid,
          facultyIds: facultyList.map((f) => f._id),
        },
      });

      if (res.success) {
        onGenerated(department, semester);
        onClose();
      } else {
        setError(res.message || 'Timetable generation failed.');
      }
    } catch (err) {
      setError(err.message || 'An error occurred during timetable generation.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white border border-[#E2E8F0] rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-6">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] bg-slate-50/70">
          <div>
            <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#4F46E5]" /> Generate Academic Timetable
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Assign faculty members by name to each subject for rule-based scheduling
            </p>
          </div>
          <button onClick={onClose} className="text-[#64748B] hover:text-[#0F172A] p-1.5 rounded-lg hover:bg-slate-100 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Scope Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div>
              <label className="block text-[11px] font-bold text-[#0F172A] mb-1">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              >
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#0F172A] mb-1">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#0F172A] mb-1">Academic Year</label>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="2024-2025">2024-2025</option>
                <option value="2025-2026">2025-2026</option>
                <option value="2026-2027">2026-2027</option>
              </select>
            </div>
          </div>

          {/* Subjects & Faculty Mappings Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#4F46E5]" /> Subjects & Assigned Faculty
                </h4>
                <p className="text-[10px] text-[#64748B] mt-0.5">
                  Select the assigned faculty member from the dropdown for each subject:
                </p>
              </div>
              <button
                type="button"
                onClick={addSubjectRow}
                className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-50 border border-indigo-200 text-[#4F46E5] hover:bg-indigo-100 rounded-lg text-xs font-bold transition"
              >
                <Plus className="w-3.5 h-3.5" /> Add Subject
              </button>
            </div>

            {loadingData ? (
              <div className="p-8 text-center text-xs text-[#64748B] font-semibold">Loading Department Faculty & Subjects...</div>
            ) : (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {subjects.map((sub, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#4F46E5] flex items-center gap-1">
                        <span className="w-5 h-5 rounded-full bg-indigo-100 text-[#4F46E5] flex items-center justify-center text-[10px] font-bold">
                          {idx + 1}
                        </span>
                        Subject #{idx + 1}
                      </span>
                      {subjects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSubjectRow(idx)}
                          className="text-slate-400 hover:text-rose-600 p-1 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      {/* Subject Name */}
                      <div className="sm:col-span-5">
                        <label className="block text-[10px] font-bold text-[#64748B] mb-0.5">Subject Name</label>
                        <input
                          type="text"
                          placeholder="e.g. Database Management Systems"
                          value={sub.name}
                          onChange={(e) => updateSubject(idx, 'name', e.target.value)}
                          className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] font-semibold focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>

                      {/* Faculty Dropdown */}
                      <div className="sm:col-span-4">
                        <label className="block text-[10px] font-bold text-[#64748B] mb-0.5">Assigned Faculty</label>
                        <select
                          value={sub.facultyId}
                          onChange={(e) => updateSubject(idx, 'facultyId', e.target.value)}
                          className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] font-semibold focus:outline-none focus:border-[#4F46E5]"
                        >
                          {facultyList.length === 0 ? (
                            <option value="">No Faculty Found</option>
                          ) : (
                            facultyList.map((f) => (
                              <option key={f._id} value={f._id}>
                                {f.user?.name || f.employeeId} ({f.employeeId || 'Faculty'})
                              </option>
                            ))
                          )}
                        </select>
                      </div>

                      {/* Periods / Week */}
                      <div className="sm:col-span-3">
                        <label className="block text-[10px] font-bold text-[#64748B] mb-0.5">Periods / Week</label>
                        <select
                          value={sub.weeklyPeriods}
                          onChange={(e) => updateSubject(idx, 'weeklyPeriods', Number(e.target.value))}
                          className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2 py-1.5 text-xs text-[#0F172A] font-semibold focus:outline-none focus:border-[#4F46E5]"
                        >
                          {[1, 2, 3, 4, 5, 6].map((p) => (
                            <option key={p} value={p}>{p} per week</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#E2E8F0] bg-slate-50/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white border border-[#CBD5E1] text-[#64748B] hover:text-[#0F172A] rounded-xl text-xs font-bold transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating || loadingData}
            className="px-6 py-2.5 bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-500/20 flex items-center gap-2 transition"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            {generating ? 'Synthesizing Schedule...' : 'Generate Timetable'}
          </button>
        </div>

      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────
   MAIN TIMETABLE VIEW
───────────────────────────────────────────── */
export const Timetable = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedSem, setSelectedSem] = useState(5);
  const [showGenerateModal, setShowGenerateModal] = useState(false);

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const timeSlots = [
    { start: '09:00', end: '10:00' },
    { start: '10:00', end: '11:00' },
    { start: '11:15', end: '12:15' },
    { start: '12:15', end: '13:15' },
    { start: '14:00', end: '15:00' },
    { start: '15:00', end: '16:00' },
  ];

  const userDeptId = user?.department?._id || user?.department;
  const isDeptRestricted = (user?.role === 'FACULTY' || user?.role === 'HOD') && userDeptId;
  const canGenerate = user?.role === 'ADMIN' || user?.role === 'HOD';

  const loadDepartments = async () => {
    try {
      const res = await fetchAPI('/master/departments');
      if (res.success && res.data.length > 0) {
        if (isDeptRestricted) {
          const filtered = res.data.filter((d) => d._id === userDeptId.toString());
          setDepartments(filtered.length > 0 ? filtered : res.data);
          setSelectedDept(userDeptId.toString());
        } else {
          setDepartments(res.data);
          setSelectedDept(res.data[0]._id);
        }
      }
    } catch (err) {
      console.error('Failed to load departments:', err);
    }
  };

  const loadTimetable = async (dept = selectedDept, sem = selectedSem) => {
    if (!dept) return;
    setLoading(true);
    try {
      const res = await fetchAPI(`/timetable?department=${dept}&semester=${sem}`);
      if (res.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load timetable:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  useEffect(() => {
    if (selectedDept) loadTimetable(selectedDept, selectedSem);
  }, [selectedDept, selectedSem]);

  const handleGenerated = (dept, sem) => {
    if (dept) setSelectedDept(dept);
    if (sem) setSelectedSem(sem);
    loadTimetable(dept || selectedDept, sem || selectedSem);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A] tracking-tight">KEC Timetable Matrix & Constraint Engine</h2>
          <p className="text-xs text-[#64748B] mt-0.5 font-medium">
            {isDeptRestricted
              ? `Assigned Department Timetable Scope: ${departments[0]?.name || 'My Department'}`
              : 'Inspect weekly master schedules, detect conflicts, and execute rule-based auto-generation.'}
          </p>
        </div>

        {canGenerate && (
          <button
            onClick={() => setShowGenerateModal(true)}
            className="px-4 py-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-500/20 flex items-center gap-2 self-start transition"
          >
            <Play className="w-4 h-4 fill-white" /> Generate Timetable
          </button>
        )}
      </div>

      {/* Selectors Bar */}
      <div className="saas-card p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4 w-full sm:w-auto">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#64748B]" />
            <span className="text-xs font-bold text-[#0F172A]">Department:</span>
          </div>
          <select
            value={selectedDept}
            disabled={isDeptRestricted}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3.5 py-1.5 text-xs text-[#0F172A] font-semibold focus:outline-none disabled:opacity-75 disabled:cursor-not-allowed"
          >
            {departments.map((d) => (
              <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-4 w-full sm:w-auto">
          <span className="text-xs font-bold text-[#0F172A]">Semester:</span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
              <button
                key={sem}
                onClick={() => setSelectedSem(sem)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${selectedSem === sem
                    ? 'bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/20'
                    : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
                  }`}
              >
                S{sem}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Conflicts Status Banner */}
      {data?.conflicts && data.conflicts.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-2">
          <div className="flex items-center gap-2 font-bold text-[#F43F5E]">
            <AlertTriangle className="w-4 h-4" /> Hard Conflicts Detected ({data.conflicts.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
            {data.conflicts.map((c, idx) => (
              <div key={idx} className="p-2.5 rounded-xl bg-white border border-rose-200 shadow-2xs">
                <span className="font-bold text-[#F43F5E] block">{c.type}</span>
                <span className="text-[#64748B]">{c.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Weekly Matrix Grid */}
      <div className="saas-card p-6 space-y-4">
        <h3 className="text-sm font-bold text-[#0F172A] flex items-center justify-between">
          <span>Weekly Academic Timetable Matrix</span>
          <span className="text-xs text-[#10B981] font-bold font-mono bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100">
            {data?.entries?.length || 0} Scheduled Periods
          </span>
        </h3>

        {loading ? (
          <div className="p-8 text-center text-[#64748B] text-xs font-semibold">Loading Timetable Matrix...</div>
        ) : !data?.entries || data.entries.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto text-[#4F46E5]">
              <Calendar className="w-7 h-7" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0F172A]">No Timetable Scheduled</p>
              <p className="text-xs text-[#64748B] mt-0.5">
                No active timetable found for this department & semester. Click "Generate Timetable" to create one!
              </p>
            </div>
            {canGenerate && (
              <button
                onClick={() => setShowGenerateModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-500/20 transition"
              >
                <Play className="w-3.5 h-3.5 fill-white" /> Generate Timetable
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B] font-bold bg-[#F8FAFC]">
                  <th className="py-3 px-3.5 rounded-l-xl w-32">Time Slot</th>
                  {days.map((d) => (
                    <th key={d} className="py-3 px-3.5">{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[#0F172A]">
                {timeSlots.map((slot) => (
                  <tr key={`${slot.start}-${slot.end}`} className="hover:bg-[#F8FAFC]/70 transition">
                    <td className="py-3 px-3.5 font-mono text-[#64748B] font-bold bg-[#F8FAFC]">
                      {slot.start} - {slot.end}
                    </td>

                    {days.map((day) => {
                      const entry = data.entries.find((e) => {
                        const entryDay = e.dayOfWeek || e.day;
                        if (entryDay !== day) return false;
                        if (e.startTime === slot.start) return true;
                        return e.startTime <= slot.start && e.endTime > slot.start;
                      });

                      return (
                        <td key={day} className="py-2.5 px-2.5 align-top">
                          {entry ? (
                            <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 space-y-1 shadow-2xs hover:shadow-xs transition">
                              <p className="font-bold text-xs text-[#0F172A] truncate" title={entry.subject?.name}>
                                {entry.subject?.name || 'Subject'}
                              </p>
                              <p className="text-[10px] text-[#4F46E5] font-semibold truncate">
                                {entry.faculty?.user?.name || entry.faculty?.employeeId || 'Faculty Member'}
                              </p>
                              <div className="flex items-center justify-between text-[10px] text-[#64748B] pt-1 border-t border-indigo-100 font-mono">
                                <span>{entry.section?.name || 'Sec-A'}</span>
                                <span className="font-bold text-[#7C3AED]">
                                  {entry.classroom?.roomNumber || entry.laboratory?.roomNumber || 'CR-101'}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="h-16 rounded-xl border border-dashed border-[#E2E8F0] flex items-center justify-center text-[10px] text-[#CBD5E1]">
                              Free Slot
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Generate Modal */}
      {showGenerateModal && (
        <GenerateModal
          departments={departments}
          initialDept={selectedDept}
          initialSem={selectedSem}
          onClose={() => setShowGenerateModal(false)}
          onGenerated={handleGenerated}
        />
      )}
    </div>
  );
};
