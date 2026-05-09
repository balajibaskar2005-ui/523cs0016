const axios = require('axios');
const reportEvent = async (layer, severity, moduleName, detail, authToken) => {
    const payload = {
        stack: layer,      
        level: severity,   
        package: moduleName, 
        message: detail
    };

    const config = {
        headers: { 'Authorization': `Bearer ${authToken}` }
    };

    try {
        const syncResponse = await axios.post('http://4.224.186.213/evaluation-service/logs', payload, config);
        console.log(`[RemoteLog] ID: ${syncResponse.data.logID} - Status: Active`);
    } catch (err) {
        // Fallback to console if network fails
        console.warn("Telemetry Sync Failed:", err.message);
    }
};

module.exports = reportEvent;