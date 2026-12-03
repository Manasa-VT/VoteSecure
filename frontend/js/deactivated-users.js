
"use strict";

document.addEventListener("DOMContentLoaded", function () {

    const API = "http://127.0.0.1:8080";

    const usersList =
        document.getElementById("deactivatedUsersList");

    const message =
        document.getElementById("message");

    const totalCount =
        document.getElementById("totalCount");

    const refreshBtn =
        document.getElementById("refreshBtn");


    // ==========================================
    // GET ADMIN TOKEN
    // ==========================================

    function getAdminToken() {

        return sessionStorage.getItem("adminToken") ||
               localStorage.getItem("adminToken") ||
               "";
    }


    // ==========================================
    // FORMAT DATE
    // ==========================================

    function formatDate(dateValue) {

        if (!dateValue) {
            return "Not available";
        }

        const date = new Date(dateValue);

        if (isNaN(date.getTime())) {
            return String(dateValue);
        }

        return date.toLocaleString("en-IN");
    }


    // ==========================================
    // CREATE TABLE CELL SAFELY
    // ==========================================

    function addCell(row, value) {

        const cell = document.createElement("td");

        cell.textContent =
            value === null ||
            value === undefined ||
            value === ""
                ? "Not available"
                : String(value);

        row.appendChild(cell);

        return cell;
    }


    // ==========================================
    // LOAD DEACTIVATED USERS
    // ==========================================

    async function loadDeactivatedUsers() {

        usersList.innerHTML = "";

        message.textContent =
            "Loading deactivated users...";

        totalCount.textContent = "Loading...";

        const token = getAdminToken();

        if (!token) {

            message.textContent =
                "Admin token missing. Please login again.";

            totalCount.textContent = "Total: 0";

            return;
        }

        try {

            const response = await fetch(
                API + "/api/admin/deactivated-voters",
                {
                    method: "GET",

                    headers: {
                        "Accept": "application/json",
                        "Authorization": "Bearer " + token
                    },

                    cache: "no-store"
                }
            );

            const data = await response.json();

            if (response.status === 401) {

                throw new Error(
                    "Admin session expired. Please login again."
                );
            }

            if (!response.ok || data.success !== true) {

                throw new Error(
                    data.message ||
                    "Unable to load deactivated users."
                );
            }

            if (!Array.isArray(data.voters)) {

                throw new Error(
                    "Invalid deactivated users response."
                );
            }

            const voters = data.voters;

            totalCount.textContent =
                "Total Deactivated Users: " + voters.length;

            if (voters.length === 0) {

                usersList.innerHTML = `
                    <tr>
                        <td colspan="6">
                            No deactivated user accounts found.
                        </td>
                    </tr>
                `;

                message.textContent =
                    "All registered voter accounts are currently active.";

                message.style.color = "#15803d";

                return;
            }

            // ==================================
            // DISPLAY USERS
            // ==================================

            voters.forEach(voter => {

                const row = document.createElement("tr");

                addCell(
                    row,
                    voter.voter_id
                );

                addCell(
                    row,
                    voter.full_name
                );

                addCell(
                    row,
                    voter.email
                );

                addCell(
                    row,
                    voter.constituency_id
                );

                addCell(
                    row,
                    formatDate(voter.created_at)
                );

                const statusCell = document.createElement("td");

                const status = document.createElement("span");

                status.className = "deactivated-status";

                status.textContent = "Deactivated";

                statusCell.appendChild(status);

                row.appendChild(statusCell);

                usersList.appendChild(row);

            });

            message.textContent =
                "Deactivated user accounts loaded successfully.";

            message.style.color = "#15803d";

        } catch (error) {

            console.error(
                "Deactivated users loading error:",
                error
            );

            usersList.innerHTML = `
                <tr>
                    <td colspan="6">
                        Unable to load deactivated users.
                    </td>
                </tr>
            `;

            totalCount.textContent = "Total: Unavailable";

            message.textContent = error.message;

            message.style.color = "#dc2626";
        }
    }


    // ==========================================
    // REFRESH BUTTON
    // ==========================================

    if (refreshBtn) {

        refreshBtn.addEventListener(
            "click",
            loadDeactivatedUsers
        );
    }


    // ==========================================
    // INITIAL LOAD
    // ==========================================

    loadDeactivatedUsers();

});
