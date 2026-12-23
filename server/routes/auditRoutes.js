const express = require('express');
const auditController = require('../controllers/auditController');
const { authenticate, authorize } = require('../middleware/auth');
const { preventAuditModification } = require('../middleware/auditGuard');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('Admin', 'Engineer'), auditController.listAuditLogs);

// Audit logs are strictly immutable
router.post('/', preventAuditModification);
router.put('/:id', preventAuditModification);
router.patch('/:id', preventAuditModification);
router.delete('/:id', preventAuditModification);

module.exports = router;
