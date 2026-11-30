const express = require('express')
const router = express.Router()
const controller = require('../../controllers/admin/reminderActivity')
const trimRequest = require('trim-request')
const ownerAuth = require('../../middleware/ownerAuth')

router.get("/reminders/test-mode-status", trimRequest.all, ownerAuth, controller.getTestModeStatus)
router.post("/reminders/test-mode-status", trimRequest.all, ownerAuth, controller.setTestMode)
router.get("/reminders/customer-test-mode-status", trimRequest.all, ownerAuth, controller.getCustomerTestModeStatus)
router.post("/reminders/customer-test-mode-status", trimRequest.all, ownerAuth, controller.setCustomerTestMode)
router.get("/reminders/admin-notify-test-mode-status", trimRequest.all, ownerAuth, controller.getAdminNotifyTestModeStatus)
router.post("/reminders/admin-notify-test-mode-status", trimRequest.all, ownerAuth, controller.setAdminNotifyTestMode)
router.get("/reminders/recent", trimRequest.all, ownerAuth, controller.listRecentReminders)
router.get("/reminders/:id/sent-preview", trimRequest.all, ownerAuth, controller.previewSentReminder)

module.exports = router;
