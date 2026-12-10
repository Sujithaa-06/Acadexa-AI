const AuditLog = require('../models/AuditLog');
const SecurityAlert = require('../models/SecurityAlert');
const { checkAnomalies } = require('../services/anomalyDetector');
const { PERMISSION_MATRIX, updateRolePermissions } = require('../config/permissions');
const { sendSuccess, sendError } = require('../utils/response');
const { logAudit } = require('../middleware/audit');

const getAuditLogs = async (req, res) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
    return sendSuccess(res, logs);
  } catch (error) {
    return sendError(res, error.message);
  }
};

const getSecurityAlerts = async (req, res) => {
  try {
    // Run rule-based anomaly detector scan
    await checkAnomalies();

    const alerts = await SecurityAlert.find()
      .populate('user', 'name email role')
      .sort({ createdAt: -1 });
    return sendSuccess(res, alerts);
  } catch (error) {
    return sendError(res, error.message);
  }
};

const resolveSecurityAlert = async (req, res) => {
  try {
    const alert = await SecurityAlert.findByIdAndUpdate(
      req.params.id,
      { status: 'RESOLVED' },
      { new: true }
    );
    return sendSuccess(res, alert, 'Security alert resolved.');
  } catch (error) {
    return sendError(res, error.message);
  }
};

const getPermissionsMatrix = async (req, res) => {
  try {
    const detailedMatrix = Object.entries(PERMISSION_MATRIX).map(([role, permissions]) => ({
      role,
      permissions,
      scope: role === 'ADMIN' ? 'Institution-Wide' : role === 'HOD' ? 'Assigned Department Only' : role === 'FACULTY' ? 'Assigned Classes & Self' : role === 'STUDENT' ? 'Enrolled Roster & Self' : 'Examination Data Only',
    }));
    return sendSuccess(res, detailedMatrix);
  } catch (error) {
    return sendError(res, error.message);
  }
};

const updatePermissionsMatrix = async (req, res) => {
  try {
    const { role, permissions } = req.body;
    if (!role || !Array.isArray(permissions)) {
      return sendError(res, 'Invalid payload: role and permissions array are required');
    }

    const updatedPermissions = updateRolePermissions(role, permissions);

    await logAudit(
      req,
      'ROLE_PERMISSIONS_UPDATED',
      'SECURITY',
      role,
      `Admin updated permissions for role '${role}'. Active permissions count: ${updatedPermissions.length}`
    );

    const detailedMatrix = Object.entries(PERMISSION_MATRIX).map(([r, perms]) => ({
      role: r,
      permissions: perms,
      scope: r === 'ADMIN' ? 'Institution-Wide' : r === 'HOD' ? 'Assigned Department Only' : r === 'FACULTY' ? 'Assigned Classes & Self' : r === 'STUDENT' ? 'Enrolled Roster & Self' : 'Examination Data Only',
    }));

    return sendSuccess(res, detailedMatrix, `Permissions successfully updated for role '${role}'.`);
  } catch (error) {
    return sendError(res, error.message);
  }
};

module.exports = {
  getAuditLogs,
  getSecurityAlerts,
  resolveSecurityAlert,
  getPermissionsMatrix,
  updatePermissionsMatrix,
};
