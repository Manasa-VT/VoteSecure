
document.addEventListener("DOMContentLoaded", function () {

    const form = document.getElementById("electionForm");
    const electionName = document.getElementById("electionName");

    const startDate = document.getElementById("startDate");
    const startTime = document.getElementById("startTime");
    const endDate = document.getElementById("endDate");
    const endTime = document.getElementById("endTime");

    const message = document.getElementById("message");
    const electionList = document.getElementById("electionList");
    const createButton = document.getElementById("createButton");

    const overlay = document.getElementById("pickerOverlay");
    const panel = document.getElementById("pickerPanel");

    const API_URL = "http://127.0.0.1:8080";

    let activeInput = null;
    let calendarYear;
    let calendarMonth;

    let selectedHour = "09";
    let selectedMinute = "00";
    let selectedPeriod = "AM";

    const months = [
        "January", "February", "March", "April",
        "May", "June", "July", "August",
        "September", "October", "November", "December"
    ];

    const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    // =====================================
    // DATE UTILITIES
    // =====================================

    function todayISO() {
        const today = new Date();

        return today.getFullYear() + "-" +
            String(today.getMonth() + 1).padStart(2, "0") + "-" +
            String(today.getDate()).padStart(2, "0");
    }

    function formatDate(iso) {
        const [year, month, day] = iso.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        return weekdays[date.getDay()] + ", " +
            day + " " + months[month - 1].substring(0, 3) +
            " " + year;
    }

    function validDate(value) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        return date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day;
    }

    function validTime(value) {
        return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    }

    // =====================================
    // OPEN CALENDAR
    // =====================================

    function openCalendar(input) {

        activeInput = input;

        const existing = input.dataset.value;

        if (existing && validDate(existing)) {
            const parts = existing.split("-").map(Number);
            calendarYear = parts[0];
            calendarMonth = parts[1] - 1;
        } else {
            const today = new Date();
            calendarYear = today.getFullYear();
            calendarMonth = today.getMonth();
        }

        renderCalendar();
        overlay.classList.add("show");
    }

    function renderCalendar() {

        let html = `
            <div class="picker-heading">
                <span>Select Date</span>
                <button type="button" class="picker-close" id="closePicker">X</button>
            </div>

            <div class="calendar-navigation">
                <button type="button" id="previousMonth">&lt;</button>

                <select id="calendarMonth">
                    ${months.map((month, index) =>
                        `<option value="${index}" ${index === calendarMonth ? "selected" : ""}>${month}</option>`
                    ).join("")}
                </select>

                <button type="button" id="nextMonth">&gt;</button>
            </div>

            <select id="calendarYear" aria-label="Select year"
                    style="margin-bottom:15px;"></select>

            <div class="calendar-grid">
        `;

        weekdays.forEach(day => {
            html += `<div class="weekday">${day}</div>`;
        });

        const firstDay = new Date(calendarYear, calendarMonth, 1).getDay();
        const totalDays = new Date(calendarYear, calendarMonth + 1, 0).getDate();

        for (let i = 0; i < firstDay; i++) {
            html += `<div class="calendar-day empty"></div>`;
        }

        const selected = activeInput.dataset.value || "";
        const today = todayISO();

        for (let day = 1; day <= totalDays; day++) {

            const iso = calendarYear + "-" +
                String(calendarMonth + 1).padStart(2, "0") + "-" +
                String(day).padStart(2, "0");

            let classes = "calendar-day";

            if (iso === selected) classes += " selected";
            if (iso === today) classes += " today";

            html += `
                <button type="button"
                    class="${classes}"
                    data-date="${iso}">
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

        // Year dropdown: current year - 10 through current year + 20
        const yearSelect = document.getElementById("calendarYear");
        const currentYear = new Date().getFullYear();

        for (let year = currentYear - 10; year <= currentYear + 20; year++) {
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

    // =====================================
    // OPEN CLOCK
    // =====================================

    function openClock(input) {

        activeInput = input;

        const existing = input.dataset.value;

        if (existing && validTime(existing)) {

            const [hour24, minute] = existing.split(":").map(Number);

            selectedPeriod = hour24 >= 12 ? "PM" : "AM";

            let hour12 = hour24 % 12;
            if (hour12 === 0) hour12 = 12;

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

        for (let h = 1; h <= 12; h++) {
            const value = String(h).padStart(2, "0");

            hours += `
                <option value="${value}" ${value === selectedHour ? "selected" : ""}>
                    ${value}
                </option>
            `;
        }

        for (let m = 0; m <= 59; m++) {
            const value = String(m).padStart(2, "0");

            minutes += `
                <option value="${value}" ${value === selectedMinute ? "selected" : ""}>
                    ${value}
                </option>
            `;
        }

        panel.innerHTML = `
            <div class="picker-heading">
                <span>Select Time</span>
                <button type="button" class="picker-close" id="closePicker">X</button>
            </div>

            <div class="time-selectors">
                <select id="clockHour" aria-label="Hour">${hours}</select>
                <select id="clockMinute" aria-label="Minute">${minutes}</select>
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

            <button type="button" class="picker-confirm" id="confirmTime">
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

    function closePicker() {
        overlay.classList.remove("show");
        activeInput = null;
    }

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
        if (event.target === overlay) closePicker();
    });

    // =====================================
    // LOAD EXISTING ELECTIONS
    // =====================================

    async function loadElections() {

        electionList.innerHTML =
            '<p class="loading">Loading elections...</p>';

        try {

            const response = await fetch(API_URL + "/api/elections");
            const data = await response.json();

            const elections = Array.isArray(data)
                ? data
                : (data.elections || []);

            electionList.innerHTML = "";

            if (!response.ok || elections.length === 0) {
                electionList.innerHTML =
                    '<p class="loading">No elections available.</p>';
                return;
            }

            elections.forEach(function (election) {

                const card = document.createElement("div");
                card.className = "election-card";

                const name = document.createElement("h3");
                name.textContent = election.election_name;

                const id = document.createElement("p");
                id.textContent = "Election ID: " + election.election_id;

                const start = document.createElement("p");
                start.textContent = "Start: " + election.start_time;

                const end = document.createElement("p");
                end.textContent = "End: " + election.end_time;

                const status = document.createElement("p");
                status.textContent = "Status: " + election.status;

                status.className =
                    "status " + String(election.status || "").toLowerCase();

                card.append(name, id, start, end, status);
                electionList.appendChild(card);
            });

        } catch (error) {

            electionList.innerHTML =
                '<p class="loading">Cannot connect to backend. Please start the server.</p>';
        }
    }

    // =====================================
    // CREATE DISTRICT ELECTION
    // =====================================

    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        message.style.color = "#fca5a5";
        message.textContent = "";

        const name = electionName.value.trim();

        const dateStart = startDate.dataset.value || "";
        const timeStart = startTime.dataset.value || "";
        const dateEnd = endDate.dataset.value || "";
        const timeEnd = endTime.dataset.value || "";

        if (!name || !dateStart || !timeStart || !dateEnd || !timeEnd) {
            message.textContent = "Please select all election details.";
            return;
        }

        if (!validDate(dateStart) || !validDate(dateEnd)) {
            message.textContent = "Please select valid dates.";
            return;
        }

        if (!validTime(timeStart) || !validTime(timeEnd)) {
            message.textContent = "Please select valid times.";
            return;
        }

        const selectedStart = dateStart + "T" + timeStart;
        const selectedEnd = dateEnd + "T" + timeEnd;

        if (selectedEnd <= selectedStart) {
            message.textContent =
                "Election end date and time must be after the start date and time.";
            return;
        }

        createButton.disabled = true;
        createButton.textContent = "Creating...";

        try {

            const response = await fetch(
                API_URL + "/api/admin/elections",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        electionName: name,
                        startDate: selectedStart,
                        endDate: selectedEnd
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || data.success === false) {
                message.textContent =
                    data.message || data.error || "Election creation failed.";
                return;
            }

            message.style.color = "#86efac";
            message.textContent =
                data.message || "District election created successfully!";

            form.reset();

            [startDate, startTime, endDate, endTime].forEach(input => {
                input.value = "";
                delete input.dataset.value;
            });

            await loadElections();

        } catch (error) {

            message.textContent =
                "Cannot connect to backend. Check whether the server is running.";

        } finally {

            createButton.disabled = false;
            createButton.textContent = "Create District Election";
        }
    });

    loadElections();

});
