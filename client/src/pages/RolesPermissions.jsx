import React, { useEffect, useState } from 'react';
import { fetchAPI } from '../services/api';
import {
  ShieldCheck, ShieldAlert, Key, CheckCircle2, Search, Sliders,
  Edit3, Save, X, Plus, Info, Check, RotateCcw, Building2, Users,
  BookOpen, Calendar, FileText, Award, Lock, Sparkles
} from 'lucide-react';

// Master Human-Friendly Permission Catalog (No Colons in UI!)
const PERMISSION_DICTIONARY = {
  'users:manage': { title: 'Manage Users & Accounts', category: 'User Management', desc: 'Create, edit, and deactivate user accounts across all roles.' },
  'departments:manage': { title: 'Manage Departments', category: 'Academic Structure', desc: 'Configure academic departments, buildings, and HOD assignments.' },
  'faculty:manage': { title: 'Manage Faculty Profiles', category: 'User Management', desc: 'Add, update, and manage faculty member profiles and max workloads.' },
  'students:manage': { title: 'Manage Student Roster', category: 'User Management', desc: 'Manage student enrollments, roll numbers, and section cohorts.' },
  'subjects:manage': { title: 'Manage Subjects & Courses', category: 'Academic Structure', desc: 'Create course subjects, set credit units, and lab requirements.' },
  'sections:manage': { title: 'Manage Class Sections', category: 'Academic Structure', desc: 'Configure student class sections and semester cohorts.' },
  'classrooms:manage': { title: 'Manage Classrooms', category: 'Facilities & Labs', desc: 'Add and configure physical classrooms, capacities, and AV facilities.' },
  'labs:manage': { title: 'Manage Laboratories', category: 'Facilities & Labs', desc: 'Manage computer & engineering labs and equipment lists.' },
  'timetable:manage': { title: 'Manage Master Timetable', category: 'Timetable & Scheduling', desc: 'Generate, edit, and publish master academic schedules.' },
  'leave:manage:all': { title: 'Manage All Leave Applications', category: 'Attendance & Leave', desc: 'Review, approve, or reject institution-wide faculty leave applications.' },
  'workload:manage:all': { title: 'Manage Global Faculty Workloads', category: 'Faculty Operations', desc: 'Monitor and balance weekly teaching hours across all departments.' },
  'simulations:manage': { title: 'Manage Digital Twin Simulations', category: 'AI & Analytics', desc: 'Run and commit what-if scenario simulations to live production.' },
  'exams:manage': { title: 'Manage Examinations', category: 'Exam Operations', desc: 'Oversee exam timetables, halls, seating, and invigilation rosters.' },
  'events:manage': { title: 'Manage Campus Events', category: 'Campus Operations', desc: 'Schedule and coordinate workshops, hackathons, and placement drives.' },
  'security:read': { title: 'View Security Alerts & Logs', category: 'Security & Compliance', desc: 'Monitor real-time security alerts and unauthorized access attempts.' },
  'security:manage': { title: 'Manage Security & Role Permissions', category: 'Security & Compliance', desc: 'Configure security policies, alert resolutions, and role permission matrices.' },
  'audit:read': { title: 'View System Audit Logs', category: 'Security & Compliance', desc: 'Access detailed system action trails and security audit records.' },
  
  // Department-Scoped Permissions
  'departments:read:dept': { title: 'View Assigned Department Details', category: 'Academic Structure', desc: 'View assigned department structure and contact details.' },
  'faculty:read:dept': { title: 'View Department Faculty', category: 'User Management', desc: 'Browse faculty members in assigned department.' },
  'faculty:manage:dept': { title: 'Manage Department Faculty Workloads', category: 'User Management', desc: 'Adjust workloads and teaching assignments for department faculty.' },
  'students:read:dept': { title: 'View Department Student List', category: 'User Management', desc: 'View student rosters and sections in assigned department.' },
  'students:manage:dept': { title: 'Manage Department Students', category: 'User Management', desc: 'Update student section assignments within department.' },
  'subjects:read:dept': { title: 'View Department Subjects', category: 'Academic Structure', desc: 'View subjects offered by assigned department.' },
  'subjects:manage:dept': { title: 'Manage Department Subjects', category: 'Academic Structure', desc: 'Update subjects and credit requirements for department.' },
  'sections:read:dept': { title: 'View Department Sections', category: 'Academic Structure', desc: 'View class sections in assigned department.' },
  'sections:manage:dept': { title: 'Manage Department Sections', category: 'Academic Structure', desc: 'Configure section capacities for department.' },
  'classrooms:read': { title: 'View Available Classrooms', category: 'Facilities & Labs', desc: 'Browse room numbers, capacities, and facilities.' },
  'labs:read:dept': { title: 'View Department Labs', category: 'Facilities & Labs', desc: 'View lab equipment and facilities assigned to department.' },
  'labs:manage:dept': { title: 'Manage Department Labs', category: 'Facilities & Labs', desc: 'Maintain lab equipment and software tools for department.' },
  'timetable:read:dept': { title: 'View Department Schedule', category: 'Timetable & Scheduling', desc: 'Access timetable schedule for assigned department.' },
  'timetable:manage:dept': { title: 'Modify Department Schedule', category: 'Timetable & Scheduling', desc: 'Adjust timetable slots and rooms for department classes.' },
  'leave:read:dept': { title: 'View Department Leave Applications', category: 'Attendance & Leave', desc: 'Track leave requests submitted by department faculty.' },
  'leave:approve:dept': { title: 'Approve Department Leave & Substitutions', category: 'Attendance & Leave', desc: 'Approve leave and accept AI-recommended substitute faculty.' },
  'workload:read:dept': { title: 'View Department Workload Stats', category: 'Faculty Operations', desc: 'Monitor workload hours and balance in assigned department.' },
  'workload:manage:dept': { title: 'Balance Department Workload', category: 'Faculty Operations', desc: 'Reallocate period assignments within department.' },
  'simulations:create:dept': { title: 'Run Department What-If Simulations', category: 'AI & Analytics', desc: 'Simulate faculty absences and events for department.' },
  'events:manage:dept': { title: 'Schedule Department Events', category: 'Campus Operations', desc: 'Schedule department-level workshops and academic seminars.' },
  'analytics:read:dept': { title: 'View Department Analytics Dashboards', category: 'AI & Analytics', desc: 'Access analytics and reporting metrics for department.' },
  'security:read:dept': { title: 'View Department Security Logs', category: 'Security & Compliance', desc: 'View security alerts relevant to department users.' },

  // Self & Personal Permissions
  'profile:read:self': { title: 'View Personal Profile', category: 'User Management', desc: 'Access own account details and credentials.' },
  'profile:update:self': { title: 'Update Personal Profile', category: 'User Management', desc: 'Update own profile information and contact details.' },
  'timetable:read:self': { title: 'View Personal Schedule', category: 'Timetable & Scheduling', desc: 'View personal weekly teaching or class schedule.' },
  'workload:read:self': { title: 'View Allocated Workload Hours', category: 'Faculty Operations', desc: 'Check assigned weekly teaching periods and maximum load.' },
  'leave:create': { title: 'Submit Leave Application', category: 'Attendance & Leave', desc: 'File a new leave request with reason and dates.' },
  'leave:read:self': { title: 'View Personal Leave History', category: 'Attendance & Leave', desc: 'Track status of submitted leave requests and AI substitutions.' },
  'students:read:assigned': { title: 'View Assigned Class Roster', category: 'User Management', desc: 'View student list for assigned teaching sections.' },
  'events:read': { title: 'View Campus Events', category: 'Campus Operations', desc: 'Browse upcoming institutional workshops and placement drives.' },
  'exams:read:self': { title: 'View Personal Exam Schedule', category: 'Exam Operations', desc: 'Check upcoming mid-term and final examination dates.' },
  'subjects:read:self': { title: 'View Enrolled Courses', category: 'Academic Structure', desc: 'View course syllabus and details for enrolled subjects.' },
  'notifications:read:self': { title: 'Receive System Alerts & Notifications', category: 'Campus Operations', desc: 'Receive personal notifications regarding schedule shifts.' },

  // Exam Cell Permissions
  'exams:create': { title: 'Schedule New Examinations', category: 'Exam Operations', desc: 'Create examination sessions, dates, and subject schedules.' },
  'exams:read': { title: 'View Master Exam Schedule', category: 'Exam Operations', desc: 'Access full institutional examination timetable.' },
  'exams:update': { title: 'Update Examination Parameters', category: 'Exam Operations', desc: 'Modify exam dates, timings, or durations.' },
  'exams:delete': { title: 'Cancel Examinations', category: 'Exam Operations', desc: 'Remove or cancel scheduled examination sessions.' },
  'exam_rooms:manage': { title: 'Allocate Exam Halls & Rooms', category: 'Exam Operations', desc: 'Assign classrooms and auditoriums for exam sessions.' },
  'seating:manage': { title: 'Generate Student Seating Plans', category: 'Exam Operations', desc: 'Auto-generate seating arrangements to prevent cheating.' },
  'invigilation:manage': { title: 'Assign Faculty Invigilators', category: 'Exam Operations', desc: 'Assign faculty members as exam room invigilators.' },
  'exam_simulation:create': { title: 'Simulate Exam Hall Capacity', category: 'AI & Analytics', desc: 'Run digital twin simulations for exam room seating.' },
  'exam_simulation:apply': { title: 'Publish Exam Seating Live', category: 'Exam Operations', desc: 'Commit exam hall seating plans to live production.' },
  'conflicts:read:exams': { title: 'View Exam Overlap Conflicts', category: 'Exam Operations', desc: 'Detect overlapping exam dates or room double-bookings.' },
};

// All available permissions catalog for editing toggle list
const ALL_SYSTEM_PERMISSIONS = Object.keys(PERMISSION_DICTIONARY);

const formatPermissionLabel = (permKey) => {
  if (PERMISSION_DICTIONARY[permKey]) {
    return PERMISSION_DICTIONARY[permKey].title;
  }
  // Fallback: convert "resource:action:scope" into clean Title Case without colons
  return permKey
    .split(':')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const getPermissionCategory = (permKey) => {
  if (PERMISSION_DICTIONARY[permKey]) {
    return PERMISSION_DICTIONARY[permKey].category;
  }
  return 'General Operations';
};

const getPermissionDescription = (permKey) => {
  if (PERMISSION_DICTIONARY[permKey]) {
    return PERMISSION_DICTIONARY[permKey].desc;
  }
  return 'Grants access to execute specific action within the system.';
};

export const RolesPermissions = () => {
  const [matrix, setMatrix] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editingRole, setEditingRole] = useState(null); // Role object currently being edited
  const [editedPermissions, setEditedPermissions] = useState([]);
  const [customPermInput, setCustomPermInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState(null);

  const loadPermissions = async () => {
    setLoading(true);
    try {
      const res = await fetchAPI('/system/permissions');
      if (res.success) setMatrix(res.data);
    } catch (err) {
      console.error('Failed to load permissions matrix:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPermissions();
  }, []);

  const roleBadges = {
    ADMIN: 'bg-rose-50 text-rose-700 border-rose-200',
    HOD: 'bg-purple-50 text-purple-700 border-purple-200',
    FACULTY: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    STUDENT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    EXAM_CELL: 'bg-amber-50 text-amber-700 border-amber-200',
  };

  const handleOpenEdit = (roleItem) => {
    setEditingRole(roleItem);
    setEditedPermissions([...roleItem.permissions]);
    setCustomPermInput('');
  };

  const handleTogglePermission = (permKey) => {
    if (editedPermissions.includes(permKey)) {
      setEditedPermissions(editedPermissions.filter((p) => p !== permKey));
    } else {
      setEditedPermissions([...editedPermissions, permKey]);
    }
  };

  const handleAddCustomPermission = () => {
    if (!customPermInput.trim()) return;
    const cleanKey = customPermInput.trim().toLowerCase().replace(/\s+/g, '_');
    if (!editedPermissions.includes(cleanKey)) {
      setEditedPermissions([...editedPermissions, cleanKey]);
    }
    setCustomPermInput('');
  };

  const handleSavePermissions = async () => {
    if (!editingRole) return;
    setSaving(true);
    try {
      const res = await fetchAPI('/system/permissions', {
        method: 'PUT',
        body: {
          role: editingRole.role,
          permissions: editedPermissions,
        },
      });

      if (res.success) {
        setMatrix(res.data);
        setFeedbackMsg(`Successfully updated permissions for role '${editingRole.role}'!`);
        setEditingRole(null);
        setTimeout(() => setFeedbackMsg(null), 4000);
      }
    } catch (err) {
      alert(err.message || 'Failed to update permissions');
    } finally {
      setSaving(false);
    }
  };

  const filteredMatrix = matrix.filter((item) => {
    const term = search.toLowerCase();
    const roleMatch = item.role.toLowerCase().includes(term);
    const scopeMatch = item.scope.toLowerCase().includes(term);
    const permMatch = item.permissions.some(
      (p) =>
        p.toLowerCase().includes(term) ||
        formatPermissionLabel(p).toLowerCase().includes(term) ||
        getPermissionCategory(p).toLowerCase().includes(term)
    );
    return roleMatch || scopeMatch || permMatch;
  });

  // Group permissions by Category for clean UI rendering
  const groupPermissionsByCategory = (permsList) => {
    const groups = {};
    permsList.forEach((perm) => {
      const cat = getPermissionCategory(perm);
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(perm);
    });
    return groups;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A] tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#4F46E5]" /> Settings → Roles & Permission Management
        </h2>
        <p className="text-xs text-[#64748B] mt-0.5 font-medium">
          Manage Role-Based Access Controls (RBAC), user capabilities, and data scope rules across the university.
        </p>
      </div>

      {feedbackMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{feedbackMsg}</span>
          </div>
          <button onClick={() => setFeedbackMsg(null)} className="text-emerald-600 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Security Architecture Banner */}
      <div className="saas-card p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm">Role-Based Access Control (RBAC) Engine</span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
              Live & Editable
            </span>
          </div>
          <p className="text-xs text-slate-300">
            Authentication → Role Permissions → Department Scope → Server-Side Enforcement.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <div className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 font-bold flex items-center gap-1.5">
            <Key className="w-3.5 h-3.5 text-indigo-300" /> 5 Registered Roles
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 font-bold flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" /> Active IDOR Guard
          </div>
        </div>
      </div>

      {/* Search Filter */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-2.5" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by role, capability (e.g. Manage Users), or category..."
          className="w-full bg-white border border-[#E2E8F0] rounded-xl pl-10 pr-4 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#4F46E5] shadow-xs"
        />
      </div>

      {/* Roles & Permissions Cards */}
      <div className="saas-card p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#4F46E5]" /> Configured System Roles & Permissions
          </h3>
          <span className="text-xs text-[#64748B] font-medium">Click "Edit Permissions" on any role to modify access rights</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#64748B] text-xs font-medium">Loading Security Matrix...</div>
        ) : filteredMatrix.length === 0 ? (
          <div className="p-8 text-center text-[#64748B] text-xs font-medium">No role matches search query.</div>
        ) : (
          <div className="space-y-6">
            {filteredMatrix.map((row) => {
              const groupedPerms = groupPermissionsByCategory(row.permissions);

              return (
                <div key={row.role} className="p-6 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-4 shadow-xs">
                  {/* Card Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
                    <div className="flex items-center gap-3">
                      <span className={`px-3 py-1 text-xs font-extrabold rounded-xl border uppercase tracking-wider ${roleBadges[row.role] || 'bg-slate-100 text-slate-800 border-slate-200'}`}>
                        {row.role} ROLE
                      </span>
                      <div className="text-xs text-[#64748B] font-semibold">
                        Data Scope: <span className="text-[#4F46E5] font-bold">{row.scope}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs text-[#64748B] font-mono font-bold bg-white px-2.5 py-1 rounded-lg border border-[#E2E8F0]">
                        {row.permissions.length} Active Capabilities
                      </span>

                      <button
                        type="button"
                        onClick={() => handleOpenEdit(row)}
                        className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-[#E2E8F0] hover:border-indigo-200 text-[#4F46E5] text-xs font-bold flex items-center gap-1.5 transition shadow-xs"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit Permissions
                      </button>
                    </div>
                  </div>

                  {/* Permissions Grouped by Category */}
                  <div className="space-y-4 pt-1">
                    {Object.entries(groupedPerms).map(([category, perms]) => (
                      <div key={category} className="space-y-2">
                        <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles className="w-3 h-3 text-[#4F46E5]" /> {category}
                        </p>

                        <div className="flex flex-wrap gap-2">
                          {perms.map((perm) => (
                            <div
                              key={perm}
                              title={getPermissionDescription(perm)}
                              className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold flex items-center gap-2 shadow-2xs hover:border-indigo-200 transition cursor-default"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] flex-shrink-0" />
                              <span>{formatPermissionLabel(perm)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Permission Editor Modal */}
      {editingRole && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden my-6 flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-slate-900 to-indigo-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[#4F46E5] text-white">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold tracking-tight">Edit Role Permissions</h3>
                  <p className="text-xs text-slate-300">
                    Role: <span className="font-bold text-white uppercase">{editingRole.role}</span> ({editingRole.scope})
                  </p>
                </div>
              </div>

              <button onClick={() => setEditingRole(null)} className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-[#F8FAFC]">
              {/* Quick Summary Banner */}
              <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-[#0F172A] flex items-center justify-between">
                <span>Select or uncheck capabilities to grant or revoke access for the <strong>{editingRole.role}</strong> role.</span>
                <span className="font-mono font-bold text-[#4F46E5] bg-white px-2.5 py-1 rounded-lg border border-indigo-200">
                  {editedPermissions.length} Enabled
                </span>
              </div>

              {/* Categorized Toggle Grid */}
              <div className="space-y-5">
                {Object.entries(
                  groupPermissionsByCategory(ALL_SYSTEM_PERMISSIONS)
                ).map(([category, perms]) => (
                  <div key={category} className="saas-card p-4 space-y-3 bg-white border border-[#E2E8F0]">
                    <h4 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#4F46E5]" /> {category}
                      </span>
                      <span className="text-[10px] text-[#64748B] font-mono">
                        {perms.filter((p) => editedPermissions.includes(p)).length} / {perms.length} Active
                      </span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {perms.map((permKey) => {
                        const isChecked = editedPermissions.includes(permKey);
                        return (
                          <button
                            key={permKey}
                            type="button"
                            onClick={() => handleTogglePermission(permKey)}
                            className={`p-3 rounded-xl border text-left transition flex items-start justify-between gap-3 ${
                              isChecked
                                ? 'bg-indigo-50/60 border-indigo-200 text-[#0F172A]'
                                : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:border-slate-300'
                            }`}
                          >
                            <div className="space-y-0.5">
                              <p className="text-xs font-bold text-[#0F172A]">{formatPermissionLabel(permKey)}</p>
                              <p className="text-[10px] text-[#64748B] line-clamp-2">{getPermissionDescription(permKey)}</p>
                            </div>

                            <div
                              className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition ${
                                isChecked
                                  ? 'bg-[#4F46E5] border-[#4F46E5] text-white'
                                  : 'bg-white border-[#CBD5E1]'
                              }`}
                            >
                              {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Custom Permission Input */}
              <div className="saas-card p-4 space-y-2 bg-white border border-[#E2E8F0]">
                <label className="block text-xs font-bold text-[#0F172A]">Add Custom Permission Capability</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customPermInput}
                    onChange={(e) => setCustomPermInput(e.target.value)}
                    placeholder="e.g. reports_export or library_access"
                    className="flex-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomPermission}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-white border-t border-[#E2E8F0] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setEditingRole(null)}
                className="px-4 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] text-xs font-semibold hover:bg-[#F1F5F9]"
              >
                Cancel / Discard
              </button>

              <button
                type="button"
                onClick={handleSavePermissions}
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-bold shadow-md shadow-indigo-500/20 flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" /> {saving ? 'Saving Matrix...' : 'Save Permission Matrix'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
