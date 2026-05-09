const axios = require('axios');
const Log = require('../logging_middleware/logger');

// CONFIGURATION
const API_CONFIG = {
    TOKEN: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJNYXBDbGFpbXMiOnsiYXVkIjoiaHR0cDovLzIwLjI0NC41Ni4xNDQvZXZhbHVhdGlvbi1zZXJ2aWNlIiwiZW1haWwiOiI1MjNjczAwMTZAaWlpdGsuYWMuaW4iLCJleHAiOjE3NzgzMDU5MDMsImlhdCI6MTc3ODMwNTAwMywiaXNzIjoiQWZmb3JkIE1lZGljYWwgVGVjaG5vbG9naWVzIFByaXZhdGUgTGltaXRlZCIsImp0aSI6IjFhNjU5NTIzLTQyMGItNDViNi1hZTlmLWY1Mjk4MmU5M2RhYiIsImxvY2FsZSI6ImVuLUlOIiwibmFtZSI6ImJhbGFqaSBiYXNrYXIiLCJzdWIiOiIzZWYyOTgzZi03NGVhLTQ3OWQtOWViYS0zNzQ4MzMyNzA2YTcifSwiZW1haWwiOiI1MjNjczAwMTZAaWlpdGsuYWMuaW4iLCJuYW1lIjoiYmFsYWppIGJhc2thciIsInJvbGxObyI6IjUyM2NzMDAxNiIsImFjY2Vzc0NvZGUiOiJ1WnlTQVQiLCJjbGllbnRJRCI6IjNlZjI5ODNmLTc0ZWEtNDc5ZC05ZWJhLTM3NDgzMzI3MDZhNyIsImNsaWVudFNlY3JldCI6ImJkcHhSVmF2TWRVbnpxSnIifQ.bp0fB0P8DfwZ3QYkIMn-DOn3q4GHxsDnJR_OxF3Rl08",
    BASE_URL: "http://4.224.186.213/evaluation-service",
    AUTH_HEADER: (token) => ({ headers: { Authorization: `Bearer ${token}` } })
};

const getOptimalSchedule = (tasks, hourLimit) => {
    const taskCount = tasks.length;
    // DP Table: rows = tasks, cols = available hours
    const matrix = Array.from({ length: taskCount + 1 }, () => Array(hourLimit + 1).fill(0));

    for (let i = 1; i <= taskCount; i++) {
        const { Duration: cost, Impact: weight } = tasks[i - 1];
        for (let j = 0; j <= hourLimit; j++) {
            if (cost <= j) {
                matrix[i][j] = Math.max(weight + matrix[i - 1][j - cost], matrix[i - 1][j]);
            } else {
                matrix[i][j] = matrix[i - 1][j];
            }
        }
    }

    // Backtracking to find selected Task IDs
    let currentScore = matrix[taskCount][hourLimit];
    let remainingHours = hourLimit;
    const selectedTaskIds = [];

    for (let i = taskCount; i > 0 && currentScore > 0; i--) {
        if (currentScore !== matrix[i - 1][remainingHours]) {
            selectedTaskIds.push(tasks[i - 1].TaskID);
            currentScore -= tasks[i - 1].Impact;
            remainingHours -= tasks[i - 1].Duration;
        }
    }

    return {
        totalScore: matrix[taskCount][hourLimit],
        scheduledTasks: selectedTaskIds
    };
};

const runVehicleMaintenanceOrchestrator = async () => {
    const { TOKEN, BASE_URL, AUTH_HEADER } = API_CONFIG;

    try {
        await Log("backend", "info", "service", "Initiating maintenance scheduling process", TOKEN);

        // Fetching resources concurrently for efficiency
        const [depotResponse, vehicleResponse] = await Promise.all([
            axios.get(`${BASE_URL}/depots`, AUTH_HEADER(TOKEN)),
            axios.get(`${BASE_URL}/vehicles`, AUTH_HEADER(TOKEN))
        ]);

        const depots = depotResponse.data.depots;
        const allVehicles = vehicleResponse.data.vehicles;

        await Log("backend", "info", "db", `Retrieved ${depots.length} depots and ${allVehicles.length} vehicles`, TOKEN);

        const finalResults = depots.map(depot => {
            const optimization = getOptimalSchedule(allVehicles, depot.MechanicHours);
            
            console.log(`✅ Depot ${depot.ID} | Limit: ${depot.MechanicHours}h | Max Impact: ${optimization.totalScore}`);
            
            return {
                depotID: depot.ID,
                ...optimization
            };
        });

        await Log("backend", "info", "controller", "Successfully calculated schedules for all depots", TOKEN);

        console.table(finalResults);

    } catch (error) {
        const errorMsg = error.response ? JSON.stringify(error.response.data) : error.message;
        console.error("Critical System Failure:", errorMsg);
        await Log("backend", "error", "handler", `System Failure: ${errorMsg}`, TOKEN);
    }
};

runVehicleMaintenanceOrchestrator();