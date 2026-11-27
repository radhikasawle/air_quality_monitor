
const co2Element = document.getElementById("co2");
const temperatureElement = document.getElementById("temperature");
const humidityElement = document.getElementById("humidity");
const ozoneElement = document.getElementById("ozone");
const no2Element = document.getElementById("no2");

const airStatusElement = document.getElementById("airStatus");
const airMessageElement = document.getElementById("airMessage");
const advisoryElement = document.getElementById("advisoryText");

const lastUpdatedElement = document.getElementById("lastUpdated");
const connectionStatusElement = document.getElementById("connectionStatus");
const statusDot = document.getElementById("statusDot");
const readingTable = document.getElementById("readingTable");

let demoInterval = null;
let port = null;
let reader = null;
let keepReading = false;

// Update the connection display
function updateConnection(status, color) {
    connectionStatusElement.textContent = status;
    statusDot.style.background = color;
}

// Update the complete dashboard
function updateDashboard(data) {

    const { co2, temperature, humidity, ozone, no2 } = data;

    co2Element.textContent = co2;
    temperatureElement.textContent = Number(temperature).toFixed(1);
    humidityElement.textContent = Number(humidity).toFixed(1);
    ozoneElement.textContent = Number(ozone).toFixed(1);
    no2Element.textContent = Number(no2).toFixed(1);

    lastUpdatedElement.textContent =
        new Date().toLocaleTimeString();

    updateTable(data);
    updateAirStatus(data);
}

// Update readings table
function updateTable(data) {

    readingTable.innerHTML = `
        <tr>
            <td>CO₂</td>
            <td>${data.co2}</td>
            <td>ppm</td>
        </tr>

        <tr>
            <td>Temperature</td>
            <td>${Number(data.temperature).toFixed(1)}</td>
            <td>°C</td>
        </tr>

        <tr>
            <td>Humidity</td>
            <td>${Number(data.humidity).toFixed(1)}</td>
            <td>%</td>
        </tr>

        <tr>
            <td>Ozone</td>
            <td>${Number(data.ozone).toFixed(1)}</td>
            <td>Sensor-specific unit</td>
        </tr>

        <tr>
            <td>Nitrogen Dioxide</td>
            <td>${Number(data.no2).toFixed(1)}</td>
            <td>Sensor-specific unit</td>
        </tr>
    `;
}

// Illustrative CO2-based status only.
// This is not an official AQI calculation.
function updateAirStatus(data) {

    if (data.co2 < 1000) {

        airStatusElement.textContent = "Good";
        airMessageElement.textContent =
            "CO2 reading is below 1000 ppm.";

        advisoryElement.textContent =
            "Continue monitoring ventilation and other pollutant readings.";

    } else if (data.co2 < 1500) {

        airStatusElement.textContent = "Moderate";
        airMessageElement.textContent =
            "CO2 reading is elevated.";

        advisoryElement.textContent =
            "Consider improving ventilation and monitoring the environment.";

    } else {

        airStatusElement.textContent = "High";
        airMessageElement.textContent =
            "CO2 reading is high.";

        advisoryElement.textContent =
            "Increase ventilation and investigate the source of elevated CO2.";
    }
}

// Generate random demo readings
function generateDemoData() {

    const data = {
        co2: Math.floor(450 + Math.random() * 1000),

        temperature: (22 + Math.random() * 8).toFixed(1),

        humidity: (35 + Math.random() * 35).toFixed(1),

        ozone: (20 + Math.random() * 30).toFixed(1),

        no2: (10 + Math.random() * 30).toFixed(1)
    };

    updateDashboard(data);
}

// Start demo mode
function startDemo() {

    stopAll();

    updateConnection("Demo Mode", "#059669");

    generateDemoData();

    demoInterval = setInterval(generateDemoData, 3000);
}

// Stop demo and serial reading
function stopAll() {

    if (demoInterval !== null) {
        clearInterval(demoInterval);
        demoInterval = null;
    }

    keepReading = false;

    updateConnection("Disconnected", "#ef4444");
}

// Connect Arduino
async function connectArduino() {

    if (!("serial" in navigator)) {
        alert("Web Serial is not supported. Use Chrome or Edge on localhost or HTTPS.");
        return;
    }

    try {

        stopAll();

        port = await navigator.serial.requestPort();

        await port.open({ baudRate: 115200 });

        updateConnection("Arduino Connected", "#059669");

        keepReading = true;

        readArduinoData();

    } catch (error) {

        console.error(error);

        updateConnection("Connection Failed", "#ef4444");

        alert("Unable to connect Arduino: " + error.message);
    }
}

// Read serial data
async function readArduinoData() {

    const decoder = new TextDecoder();
    let buffer = "";

    try {

        while (port && port.readable && keepReading) {

            reader = port.readable.getReader();

            try {

                while (keepReading) {

                    const { value, done } = await reader.read();

                    if (done) {
                        break;
                    }

                    buffer += decoder.decode(value, { stream: true });

                    let lines = buffer.split(/\r?\n/);

                    buffer = lines.pop();

                    for (let line of lines) {

                        line = line.trim();

                        if (!line) {
                            continue;
                        }

                        const values = line.split(",").map(Number);

                        if (values.length !== 5 ||
                            !values.every(Number.isFinite)) {
                            console.warn("Invalid sensor line:", line);
                            continue;
                        }

                        const [co2, temperature, humidity, ozone, no2] = values;

                        if (co2 <= 0 ||
                            temperature < -40 || temperature > 85 ||
                            humidity < 0 || humidity > 100) {
                            console.warn("Sensor values outside expected range:", values);
                            continue;
                        }

                        updateDashboard({
                            co2,
                            temperature,
                            humidity,
                            ozone,
                            no2
                        });
                    }
                }

            } finally {

                reader.releaseLock();
                reader = null;
            }
        }

    } catch (error) {

        console.error("Serial reading error:", error);

        updateConnection("Reading Error", "#ef4444");

    }
}

// Button events
document.getElementById("demoBtn")
    .addEventListener("click", startDemo);

document.getElementById("connectBtn")
    .addEventListener("click", connectArduino);

document.getElementById("stopBtn")
    .addEventListener("click", stopAll);

// Initial connection status
updateConnection("Disconnected", "#ef4444");
