
"use strict";

document.addEventListener("DOMContentLoaded", function () {

    const API_URL = "http://127.0.0.1:8080";

    const form = document.getElementById("electionForm");
    const electionName = document.getElementById("electionName");
    const districtId = document.getElementById("districtId");
    const startDate = document.getElementById("startDate");
    const endDate = document.getElementById("endDate");
    const startTime = document.getElementById("startTime");
    const endTime = document.getElementById("endTime");
    const message = document.getElementById("message");
    const electionList = document.getElementById("electionList");
    const createButton = document.getElementById("createButton");
    const overlay = document.getElementById("pickerOverlay");
    const panel = document.getElementById("pickerPanel");

    if (!form || !electionName || !districtId ||
        !startDate || !endDate || !startTime || !endTime ||
        !message || !electionList || !createButton ||
        !overlay || !panel) {
        console.error("Manage Elections: Required HTML elements are missing.");
        return;
    }

    let activeInput = null;
    let calendarYear;
    let calendarMonth;
    let selectedHour = "09";
    let selectedMinute = "00";
    let selectedPeriod = "AM";
    let editingElectionId = null;

    const months = [
        "January", "February", "March", "April",
        "May", "June", "July", "August",
        "September", "October", "November", "December"
    ];

    const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    // =====================================
    // ELECTION NAME TO DISTRICT MAPPING
    // =====================================

    const electionDistrictMap = {
        "bengaluru urban zilla panchayat election 2026": 2,
        "bengaluru urban district panchayat election 2026": 2,

        "mysuru zilla panchayat election 2026": 1,
        "mysuru district panchayat election 2026": 1,

        "mandya zilla panchayat election 2026": 3,
        "mandya district panchayat election 2026": 3,

        "tumakuru zilla panchayat election 2026": 4,
        "tumakuru district panchayat election 2026": 4,

        "hassan zilla panchayat election 2026": 5,
        "hassan district panchayat election 2026": 5,

        "belagavi zilla panchayat election 2026": 6,
        "belagavi district panchayat election 2026": 6,

        "dharwad zilla panchayat election 2026": 7,
        "dharwad district panchayat election 2026": 7,

        "shivamogga zilla panchayat election 2026": 8,
        "shivamogga district panchayat election 2026": 8,

        "udupi zilla panchayat election 2026": 9,
        "udupi district panchayat election 2026": 9,

        "dakshina kannada zilla panchayat election 2026": 10,
        "dakshina kannada district panchayat election 2026": 10
    };

    // =====================================
    // ADMIN AUTHENTICATION
    // =====================================

    function getAdminToken() {
        return sessionStorage.getItem("adminToken") ||
            localStorage.getItem("adminToken") ||
            sessionStorage.getItem("admin_token") ||
            localStorage.getItem("admin_token") ||
            "";
    }

    function getAdminHeaders(extraHeaders = {}) {
        const headers = {
            "Accept": "application/json",
            ...extraHeaders
        };

        const token = getAdminToken();

        if (token) {
            headers["Authorization"] = "Bearer " + token;
        }

        return headers;
    }

    // =====================================
    // GENERAL UTILITIES
    // =====================================

    function todayISO() {
        const today = new Date();

        return today.getFullYear() + "-" +
            String(today.getMonth() + 1).padStart(2, "0") + "-" +
            String(today.getDate()).padStart(2, "0");
    }

    function formatDate(value) {
        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        return weekdays[date.getDay()] + ", " +
            day + " " + months[month - 1] + " " + year;
    }

    function validDate(value) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return false;
        }

        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        return date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day;
    }

    function validTime(value) {
        return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    }

    function normalizeName(value) {
        return String(value || "")
            .trim()
            .replace(/\s+/g, " ")
            .toLowerCase();
    }

    async function readResponse(response) {
        const responseText = await response.text();

        if (!responseText) {
            return {};
        }

        try {
            return JSON.parse(responseText);
        } catch {
            return { message: responseText };
        }
    }

    function extractElections(data) {
        if (Array.isArray(data)) return data;
        if (Array.isArray(data.elections)) return data.elections;
        if (Array.isArray(data.data)) return data.data;
        if (Array.isArray(data.results)) return data.results;

        return null;
    }

    function getElectionId(election) {
        return election.election_id ??
            election.electionId ??
            election.id;
    }

    function getElectionName(election) {
        return election.election_name ??
            election.electionName ??
            election.name ??
            "";
    }

    function splitDateTime(value) {
        const normalized = String(value || "").replace("T", " ");
        const parts = normalized.split(" ");

        if (parts.length < 2) return null;

        const date = parts[0];
        const time = parts[1].slice(0, 5);

        if (!validDate(date) || !validTime(time)) return null;

        return { date, time };
    }

    function displayTime(value) {
        const [h, m] = value.split(":").map(Number);
        const period = h >= 12 ? "PM" : "AM";

        let hour = h % 12;
        if (hour === 0) hour = 12;

        return String(hour).padStart(2, "0") + ":" +
            String(m).padStart(2, "0") + " " + period;
    }

    function resetElectionForm() {
        form.reset();

        [startDate, endDate, startTime, endTime].forEach(input => {
            input.value = "";
            delete input.dataset.value;
        });

        editingElectionId = null;
        createButton.textContent = "Create District Election";
    }

    // =====================================
    // EDIT ELECTION - CORRECTED
    // =====================================

    function editElection(election) {

        if (String(election.status || "").toUpperCase() !== "UPCOMING") {
            alert("Only upcoming elections can be edited.");
            return;
        }

        const id = getElectionId(election);
        const nameValue = getElectionName(election);

        const start = splitDateTime(
            election.start_time ?? election.startDate
        );

        const end = splitDateTime(
            election.end_time ?? election.endDate
        );

        if (id === undefined || id === null || !start || !end) {
            alert("Election ID, start date or end date is missing in GET /api/elections.");
            return;
        }

        // Get district ID from API.
        let district = election.district_id ?? election.districtId;

        // FIX 1:
        // If API returns NULL district ID, identify it from election name.
        if (district === null || district === undefined || district === "") {
            district = electionDistrictMap[normalizeName(nameValue)];
        }

        if (!district || !Number.isInteger(Number(district))) {
            alert("District ID could not be identified for this election.");
            return;
        }

        // FIX 2:
        // Find election name in dropdown.
        let matchingOption = Array.from(electionName.options)
            .find(option =>
                normalizeName(option.value) === normalizeName(nameValue)
            );

        // If election name is missing, add it automatically.
        if (!matchingOption) {
            matchingOption = new Option(nameValue, nameValue);
            electionName.add(matchingOption);
        }

        // Find district in district dropdown.
        let districtOption = Array.from(districtId.options)
            .find(option => option.value === String(district));

        // Add district option if it is missing.
        if (!districtOption) {
            districtOption = new Option(
                "District ID " + district,
                String(district)
            );

            districtId.add(districtOption);
        }

        // Populate election form.
        electionName.value = matchingOption.value;
        districtId.value = String(district);

        startDate.dataset.value = start.date;
        startDate.value = formatDate(start.date);

        startTime.dataset.value = start.time;
        startTime.value = displayTime(start.time);

        endDate.dataset.value = end.date;
        endDate.value = formatDate(end.date);

        endTime.dataset.value = end.time;
        endTime.value = displayTime(end.time);

        editingElectionId = Number(id);

        createButton.textContent = "Update District Election";

        message.style.color = "#1e3a8a";
        message.textContent =
            "Editing Election ID " + id +
            ". Change the details and click Update District Election.";

        form.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // =====================================
    // ACTIVATE ELECTION
    // =====================================

    async function activateElection(electionId, button) {
        if (!confirm("Activate this election now? It can only be activated during its scheduled time and when candidates exist.")) {
            return;
        }

        button.disabled = true;
        button.textContent = "Activating...";
        message.textContent = "";

        try {
            const response = await fetch(
                API_URL + "/api/admin/elections/" +
                encodeURIComponent(electionId) + "/activate",
                {
                    method: "PUT",
                    headers: getAdminHeaders()
                }
            );

            const data = await readResponse(response);

            if (!response.ok || data.success !== true) {
                throw new Error(
                    data.message || data.error ||
                    "Election could not be activated."
                );
            }

            message.style.color = "#86efac";
            message.textContent =
                data.message || "Election activated successfully!";

            await loadElections();

        } catch (error) {
            message.style.color = "#fca5a5";
            message.textContent = error.message || "Activation failed.";

            button.disabled = false;
            button.textContent = "Activate Election";
        }
    }

    // =====================================
    // LOAD ELECTIONS FROM BACKEND
    // =====================================

    async function getElections() {
        const response = await fetch(API_URL + "/api/elections", {
            method: "GET",
            cache: "no-store",
            headers: getAdminHeaders()
        });

        const data = await readResponse(response);

        if (!response.ok) {
            throw new Error(
                data.message ||
                data.error ||
                "Could not load elections. HTTP " + response.status
            );
        }

        const elections = extractElections(data);

        if (!elections) {
            throw new Error(
                "GET /api/elections did not return an election list."
            );
        }

        return elections;
    }

    // =====================================
    // CALENDAR AND CLOCK
    // =====================================

    function closePicker() {
        overlay.classList.remove("show");
        activeInput = null;
    }

    function openCalendar(input) {
        activeInput = input;

        const existing = input.dataset.value;

        if (existing && validDate(existing)) {
            const parts = existing.split("-").map(Number);
            calendarYear = parts[0];
            calendarMonth = parts[1] - 1;
        } else {
            const now = new Date();
            calendarYear = now.getFullYear();
            calendarMonth = now.getMonth();
        }

        renderCalendar();
        overlay.classList.add("show");
    }

    function renderCalendar() {
        let html = `
            <div class="picker-heading">
                <span>Select Election Date</span>
                <button type="button" class="picker-close"
                        id="closePicker">X</button>
            </div>

            <div class="calendar-navigation">
                <button type="button" id="previousMonth">&lt;</button>

                <select id="calendarMonth">
                    ${months.map((month, index) => `
                        <option value="${index}"
                            ${index === calendarMonth ? "selected" : ""}>
                            ${month}
                        </option>
                    `).join("")}
                </select>

                <button type="button" id="nextMonth">&gt;</button>
            </div>

            <label for="calendarYear">Select Year</label>
            <select id="calendarYear"></select>

            <div class="calendar-grid">
                ${weekdays.map(day =>
                    `<div class="weekday">${day}</div>`
                ).join("")}
        `;

        const firstDay =
            new Date(calendarYear, calendarMonth, 1).getDay();

        const totalDays =
            new Date(calendarYear, calendarMonth + 1, 0).getDate();

        for (let i = 0; i < firstDay; i++) {
            html += `<div class="calendar-day empty"></div>`;
        }

        const selected = activeInput.dataset.value || "";
        const today = todayISO();

        for (let day = 1; day <= totalDays; day++) {
            const value = calendarYear + "-" +
                String(calendarMonth + 1).padStart(2, "0") + "-" +
                String(day).padStart(2, "0");

            let classes = "calendar-day";

            if (value === selected) classes += " selected";
            if (value === today) classes += " today";

            html += `
                <button type="button"
                    class="${classes}"
                    data-date="${value}">
                    ${day}
                </button>
            `;
        }

        html += `
            </div>

            <div class="calendar-footer">
                <button type="button" id="todayButton">Today</button>
                <button type="button" id="cancelCalendar">Cancel</button>
            </div>
        `;

        panel.innerHTML = html;

        const yearSelect = document.getElementById("calendarYear");
        const currentYear = new Date().getFullYear();

        for (let year = currentYear - 10;
             year <= currentYear + 20;
             year++) {

            const option = document.createElement("option");

            option.value = year;
            option.textContent = year;
            option.selected = year === calendarYear;

            yearSelect.appendChild(option);
        }

        document.getElementById("previousMonth").onclick = function () {
            calendarMonth--;

            if (calendarMonth < 0) {
                calendarMonth = 11;
                calendarYear--;
            }

            renderCalendar();
        };

        document.getElementById("nextMonth").onclick = function () {
            calendarMonth++;

            if (calendarMonth > 11) {
                calendarMonth = 0;
                calendarYear++;
            }

            renderCalendar();
        };

        document.getElementById("calendarMonth").onchange = function () {
            calendarMonth = Number(this.value);
            renderCalendar();
        };

        yearSelect.onchange = function () {
            calendarYear = Number(this.value);
            renderCalendar();
        };

        panel.querySelectorAll("[data-date]").forEach(button => {
            button.onclick = function () {
                const value = this.dataset.date;

                activeInput.dataset.value = value;
                activeInput.value = formatDate(value);

                closePicker();
            };
        });

        document.getElementById("todayButton").onclick = function () {
            const value = todayISO();

            activeInput.dataset.value = value;
            activeInput.value = formatDate(value);

            closePicker();
        };

        document.getElementById("cancelCalendar").onclick = closePicker;
        document.getElementById("closePicker").onclick = closePicker;
    }

    function openClock(input) {
        activeInput = input;

        const existing = input.dataset.value;

        if (existing && validTime(existing)) {
            const [hour24, minute] = existing.split(":").map(Number);

            selectedPeriod = hour24 >= 12 ? "PM" : "AM";

            let hour12 = hour24 % 12;

            if (hour12 === 0) {
                hour12 = 12;
            }

            selectedHour = String(hour12).padStart(2, "0");
            selectedMinute = String(minute).padStart(2, "0");

        } else {
            selectedHour = "09";
            selectedMinute = "00";
            selectedPeriod = "AM";
        }

        renderClock();
        overlay.classList.add("show");
    }

    function renderClock() {
        let hours = "";
        let minutes = "";

        for (let hour = 1; hour <= 12; hour++) {
            const value = String(hour).padStart(2, "0");

            hours += `
                <option value="${value}"
                    ${value === selectedHour ? "selected" : ""}>
                    ${value}
                </option>
            `;
        }

        for (let minute = 0; minute <= 59; minute++) {
            const value = String(minute).padStart(2, "0");

            minutes += `
                <option value="${value}"
                    ${value === selectedMinute ? "selected" : ""}>
                    ${value}
                </option>
            `;
        }

        panel.innerHTML = `
            <div class="picker-heading">
                <span>Select Election Time</span>
                <button type="button" class="picker-close"
                        id="closePicker">X</button>
            </div>

            <div class="time-selectors">
                <select id="clockHour" aria-label="Hour">
                    ${hours}
                </select>

                <select id="clockMinute" aria-label="Minute">
                    ${minutes}
                </select>
            </div>

            <div class="ampm-buttons">
                <button type="button" id="amButton"
                    class="${selectedPeriod === "AM" ? "selected" : ""}">
                    AM
                </button>

                <button type="button" id="pmButton"
                    class="${selectedPeriod === "PM" ? "selected" : ""}">
                    PM
                </button>
            </div>

            <button type="button" class="picker-confirm"
                    id="confirmTime">
                Confirm Time
            </button>
        `;

        document.getElementById("clockHour").onchange = function () {
            selectedHour = this.value;
        };

        document.getElementById("clockMinute").onchange = function () {
            selectedMinute = this.value;
        };

        document.getElementById("amButton").onclick = function () {
            selectedPeriod = "AM";
            renderClock();
        };

        document.getElementById("pmButton").onclick = function () {
            selectedPeriod = "PM";
            renderClock();
        };

        document.getElementById("confirmTime").onclick = function () {
            let hour = Number(selectedHour);

            if (selectedPeriod === "AM" && hour === 12) {
                hour = 0;
            } else if (selectedPeriod === "PM" && hour !== 12) {
                hour += 12;
            }

            const value =
                String(hour).padStart(2, "0") + ":" + selectedMinute;

            activeInput.dataset.value = value;

            activeInput.value =
                selectedHour + ":" + selectedMinute + " " + selectedPeriod;

            closePicker();
        };

        document.getElementById("closePicker").onclick = closePicker;
    }

    // =====================================
    // PICKER EVENTS
    // =====================================

    [startDate, endDate].forEach(input => {
        input.addEventListener("click", function () {
            openCalendar(this);
        });
    });

    [startTime, endTime].forEach(input => {
        input.addEventListener("click", function () {
            openClock(this);
        });
    });

    overlay.addEventListener("click", function (event) {
        if (event.target === overlay) {
            closePicker();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            closePicker();
        }
    });

    // =====================================
    // DISPLAY EXISTING ELECTIONS
    // =====================================

    async function loadElections() {
        electionList.innerHTML =
            '<p class="loading">Loading elections...</p>';

        try {
            const elections = await getElections();

            const seenIds = new Set();
            const seenNames = new Set();

            const uniqueElections = elections.filter(election => {
                const id = getElectionId(election);
                const nameKey = normalizeName(getElectionName(election));

                if (id === undefined || id === null || !nameKey) {
                    return false;
                }

                const idKey = String(id);

                if (seenIds.has(idKey) || seenNames.has(nameKey)) {
                    return false;
                }

                seenIds.add(idKey);
                seenNames.add(nameKey);

                return true;
            });

            electionList.innerHTML = "";

            if (uniqueElections.length === 0) {
                electionList.innerHTML =
                    '<p class="loading">No elections available.</p>';

                return uniqueElections;
            }

            uniqueElections.forEach(election => {
                const card = document.createElement("div");
                card.className = "election-card";

                const name = document.createElement("h3");
                name.textContent =
                    getElectionName(election) || "Unnamed Election";

                const idValue = getElectionId(election);

                const id = document.createElement("p");
                id.textContent = "Election ID: " + idValue;

                const district = document.createElement("p");
                district.textContent =
                    "District: " +
                    (election.district_name ||
                     election.districtName ||
                     election.district_id ||
                     "Not provided by API");

                const start = document.createElement("p");
                start.textContent = "Start: " +
                    (election.start_time ??
                     election.startDate ??
                     "Not available");

                const end = document.createElement("p");
                end.textContent = "End: " +
                    (election.end_time ??
                     election.endDate ??
                     "Not available");

                const status = document.createElement("p");
                const electionStatus = election.status || "UNKNOWN";

                status.textContent = "Status: " + electionStatus;

                status.className =
                    "status " + String(electionStatus).toLowerCase();

                card.append(name, id, district, start, end, status);

                if (String(electionStatus).toUpperCase() === "UPCOMING") {
                    const editButton = document.createElement("button");

                    editButton.type = "button";
                    editButton.textContent = "Edit Election";
                    editButton.style.width = "100%";
                    editButton.style.marginTop = "12px";

                    editButton.addEventListener("click", () =>
                        editElection(election)
                    );

                    card.appendChild(editButton);

                    const activateButton = document.createElement("button");

                    activateButton.type = "button";
                    activateButton.textContent = "Activate Election";
                    activateButton.style.width = "100%";
                    activateButton.style.marginTop = "10px";
                    activateButton.style.background = "#15803d";

                    activateButton.addEventListener("click", () =>
                        activateElection(idValue, activateButton)
                    );

                    card.appendChild(activateButton);
                }

                const deleteButton = document.createElement("button");

                deleteButton.type = "button";
                deleteButton.className = "delete-election-btn";
                deleteButton.textContent = "Delete This Election";

                deleteButton.addEventListener("click", function () {
                    deleteElection(
                        idValue,
                        name.textContent,
                        deleteButton
                    );
                });

                card.appendChild(deleteButton);
                electionList.appendChild(card);
            });

            return uniqueElections;

        } catch (error) {
            electionList.innerHTML =
                '<p class="loading">Unable to load elections. ' +
                'Check that the backend is running and GET /api/elections works.</p>';

            console.error("Load elections error:", error);
            throw error;
        }
    }

    // =====================================
    // DELETE ELECTION
    // =====================================

    async function deleteElection(electionIdValue, electionTitle, button) {
        const confirmed = confirm(
            "Are you sure you want to delete this election?\n\n" +
            electionTitle +
            "\nElection ID: " + electionIdValue +
            "\n\nElections with votes cannot be deleted."
        );

        if (!confirmed) {
            return;
        }

        button.disabled = true;
        button.textContent = "Deleting...";
        message.textContent = "";

        try {
            const response = await fetch(
                API_URL + "/api/admin/elections/" +
                encodeURIComponent(electionIdValue),
                {
                    method: "DELETE",
                    headers: getAdminHeaders()
                }
            );

            const data = await readResponse(response);

            if (!response.ok || data.success !== true) {
                throw new Error(
                    data.message ||
                    data.error ||
                    "Election could not be deleted."
                );
            }

            message.style.color = "#86efac";
            message.textContent =
                data.message || "Election deleted successfully!";

            alert("Election deleted successfully!");

            await loadElections();

        } catch (error) {
            message.style.color = "#fca5a5";
            message.textContent =
                error.message || "Delete request failed.";

            button.disabled = false;
            button.textContent = "Delete This Election";

            console.error("Delete error:", error);
        }
    }

    // =====================================
    // CREATE OR UPDATE DISTRICT ELECTION
    // =====================================

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (createButton.disabled) {
            return;
        }

        message.textContent = "";

        const name = electionName.value.trim();
        const selectedDistrictId = Number(districtId.value);

        const selectedDistrictName =
            districtId.options[districtId.selectedIndex]?.text || "";

        const dateStart = startDate.dataset.value || "";
        const timeStart = startTime.dataset.value || "";
        const dateEnd = endDate.dataset.value || "";
        const timeEnd = endTime.dataset.value || "";

        if (!name || !selectedDistrictId ||
            !dateStart || !timeStart || !dateEnd || !timeEnd) {

            message.style.color = "#fca5a5";
            message.textContent =
                "Please select election name, district, both dates and both times.";

            return;
        }

        const expectedDistrictId =
            electionDistrictMap[normalizeName(name)];

        if (!expectedDistrictId) {
            message.style.color = "#fca5a5";
            message.textContent =
                "Invalid election name. Please use a listed district election name.";

            return;
        }

        if (selectedDistrictId !== expectedDistrictId) {
            message.style.color = "#fca5a5";
            message.textContent =
                "Selected district does not match the election name.";

            return;
        }

        if (!validDate(dateStart) || !validDate(dateEnd) ||
            !validTime(timeStart) || !validTime(timeEnd)) {

            message.style.color = "#fca5a5";
            message.textContent = "Please select valid dates and times.";

            return;
        }

        const selectedStart = dateStart + "T" + timeStart + ":00";
        const selectedEnd = dateEnd + "T" + timeEnd + ":00";

        if (new Date(selectedEnd) <= new Date(selectedStart)) {
            message.style.color = "#fca5a5";
            message.textContent =
                "Election end date and time must be after the start date and time.";

            return;
        }

        createButton.disabled = true;
        createButton.textContent = "Checking election...";

        try {
            const latestElections = await getElections();
            const normalizedName = normalizeName(name);

            const duplicateExists = latestElections.some(election =>
                normalizeName(getElectionName(election)) === normalizedName &&
                Number(getElectionId(election)) !== Number(editingElectionId)
            );

            if (duplicateExists) {
                throw new Error("This district election already exists.");
            }

            const isEditing = editingElectionId !== null;

            createButton.textContent = isEditing
                ? "Updating election..."
                : "Creating election...";

            const requestUrl = isEditing
                ? API_URL + "/api/admin/elections/" +
                    encodeURIComponent(editingElectionId)
                : API_URL + "/api/admin/elections";

            const response = await fetch(requestUrl, {
                method: isEditing ? "PUT" : "POST",
                headers: getAdminHeaders({
                    "Content-Type": "application/json"
                }),
                body: JSON.stringify({
                    electionName: name,
                    districtId: selectedDistrictId,
                    startDate: selectedStart,
                    endDate: selectedEnd
                })
            });

            const data = await readResponse(response);

            if (!response.ok || data.success !== true) {
                throw new Error(
                    data.message ||
                    data.error ||
                    "The backend did not confirm election creation."
                );
            }

            createButton.textContent = "Verifying saved election...";

            const refreshedElections = await getElections();

            const savedElection = refreshedElections.find(election =>
                (isEditing
                    ? Number(getElectionId(election)) === Number(editingElectionId)
                    : normalizeName(getElectionName(election)) === normalizedName) &&
                Number(election.district_id ?? election.districtId) === selectedDistrictId
            );

            if (!savedElection) {
                throw new Error(
                    "Backend reported success, but the saved election " +
                    "with the selected district was not returned by GET /api/elections."
                );
            }

            message.style.color = "#86efac";
            message.textContent = isEditing
                ? "District election updated successfully!"
                : "District election created and saved successfully!";

            resetElectionForm();

            await loadElections();

            alert(
                "SUCCESS!\n\n" +
                name +
                "\nDistrict: " + selectedDistrictName +
                "\nElection ID: " + getElectionId(savedElection) +
                (isEditing
                    ? "\n\nDistrict election updated successfully!"
                    : "\n\nDistrict election created successfully!")
            );

        } catch (error) {
            message.style.color = "#fca5a5";
            message.textContent =
                error.message || "Unable to create the election.";

            console.error("Create election error:", error);

        } finally {
            createButton.disabled = false;

            createButton.textContent = editingElectionId !== null
                ? "Update District Election"
                : "Create District Election";
        }
    });

    // =====================================
    // INITIAL LOAD
    // =====================================

    loadElections().catch(error => {
        console.error("Initial election loading failed:", error);
    });

});
