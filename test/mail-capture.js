'use strict';

const { getCapturedMails, resetCapturedMails } = require('../server');

function mailLines() {
    return getCapturedMails().map((mail) => `${mail.to} ${mail.subject}`);
}

function notifyMails() {
    return getCapturedMails().filter((mail) => mail.to === 'info@matchvermogen.nl');
}

module.exports = {
    getCapturedMails,
    resetCapturedMails,
    mailLines,
    notifyMails,
};
