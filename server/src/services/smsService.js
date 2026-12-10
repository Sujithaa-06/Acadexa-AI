/**
 * smsService.js — SMS notification service via Fast2SMS (India)
 *
 * To enable real SMS delivery:
 *   1. Sign up free at https://www.fast2sms.com
 *   2. Go to Dashboard → Dev API → Copy your API Key
 *   3. Add to server/.env:  FAST2SMS_API_KEY=your_key_here
 *
 * Without the key, this service logs to console only.
 */
'use strict';

const https = require('https');

/**
 * Send SMS notification to substitute faculty about class reassignment.
 * @param {string} phone           - 10-digit Indian mobile number
 * @param {string} substituteName  - Name of substitute faculty
 * @param {string} absentName      - Name of absent faculty
 * @param {string} startDate       - Leave start date string
 * @param {string} endDate         - Leave end date string
 * @param {number} classCount      - Number of classes being reassigned
 * @returns {Promise<{success: boolean, delivered: boolean, message?: string}>}
 */
const sendClassChangeSMS = async (
  phone,
  substituteName,
  absentName,
  startDate,
  endDate,
  classCount
) => {
  const apiKey = process.env.FAST2SMS_API_KEY;
  const cleanPhone = (phone || '').replace(/\D/g, '').slice(-10);

  const message = `KEC Academic Alert: Dear ${substituteName}, you have been assigned to cover ${classCount} class(es) of ${absentName} from ${startDate} to ${endDate}. Please report to the scheduled classrooms. - KEC Operations`;

  // Console log always
  console.log('\n==============================================');
  console.log('📱 [SMS SERVICE] Class Change Notification');
  console.log(`   To: +91-${cleanPhone} (${substituteName})`);
  console.log(`   Absent: ${absentName} | Period: ${startDate} → ${endDate}`);
  console.log(`   Classes: ${classCount}`);
  console.log(`   Message: ${message}`);
  console.log('==============================================\n');

  if (!apiKey || apiKey === 'your_fast2sms_api_key_here') {
    console.log('ℹ️  [SMS SERVICE] No Fast2SMS API key configured. SMS logged to console only.');
    console.log('   To enable real SMS: Add FAST2SMS_API_KEY=<key> to server/.env\n');
    return { success: true, delivered: false, message: 'SMS logged (no API key configured)' };
  }

  if (!cleanPhone || cleanPhone.length !== 10) {
    console.warn(`⚠️  [SMS SERVICE] Invalid phone number: "${phone}" — SMS skipped.`);
    return { success: false, delivered: false, message: 'Invalid phone number' };
  }

  return new Promise((resolve) => {
    const postData = JSON.stringify({
      route       : 'q',       // Quick Transactional route
      numbers     : cleanPhone,
      message     : message,
      language    : 'english',
      flash       : 0,
    });

    const options = {
      hostname: 'www.fast2sms.com',
      path    : '/dev/bulkV2',
      method  : 'POST',
      headers : {
        authorization  : apiKey,
        'Content-Type' : 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          if (parsed.return === true) {
            console.log(`✅ [SMS SERVICE] SMS sent successfully to +91-${cleanPhone}`);
            resolve({ success: true, delivered: true, requestId: parsed.request_id });
          } else {
            console.error(`❌ [SMS SERVICE] Fast2SMS error:`, parsed.message || body);
            resolve({ success: false, delivered: false, message: parsed.message || 'SMS failed' });
          }
        } catch (e) {
          console.error(`❌ [SMS SERVICE] Failed to parse response:`, body.slice(0, 200));
          resolve({ success: false, delivered: false, message: 'Parse error' });
        }
      });
    });

    req.on('error', (err) => {
      console.error(`❌ [SMS SERVICE] Network error:`, err.message);
      resolve({ success: false, delivered: false, message: err.message });
    });

    req.write(postData);
    req.end();
  });
};

module.exports = { sendClassChangeSMS };
