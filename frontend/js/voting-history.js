
"use strict";

const API = "http://127.0.0.1:8080";

const voterId =
    sessionStorage.getItem("voterId") ||
    localStorage.getItem("voterId");

const fullName =
    sessionStorage.getItem("fullName") ||
    localStorage.getItem("fullName") ||
    "Voter";

const voterInfo = document.getElementById("voterInfo");
const message = document.getElementById("message");
const historyBody = document.getElementById("historyBody");

// GO BACK
function goBack() {
    window.location.href = "./dashboard.html";
}

// SAFE HTML
function escapeHTML(value) {
    const element = document.createElement("div");
    element.textContent = String(value ?? "N/A");
    return element.innerHTML;
}

// FORMAT DATE
function formatDate(value) {
    if (!value) return "N/A";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

// DISPLAY VOTER INFORMATION
function displayVoterInfo(constituency) {
    voterInfo.innerHTML = `
        <strong>Name:</strong> ${escapeHTML(fullName)}<br>
        <strong>Voter ID:</strong> ${escapeHTML(voterId)}<br>
        <strong>Constituency:</strong> ${escapeHTML(
            constituency || "Not available"
        )}
    `;
}

// DISPLAY EMPTY HISTORY
function displayEmptyHistory() {
    historyBody.innerHTML = "";
    message.style.display = "block";
    message.className = "message";
    message.textContent = "No voting history found.";
}

// LOAD VOTING HISTORY
async function loadVotingHistory() {

    if (!voterId) {
        voterInfo.textContent =
            "Voter ID is missing. Please log in again.";

        message.style.display = "block";
        message.textContent = "Please log in again.";
        return;
    }

    displayVoterInfo("Loading...");

    historyBody.innerHTML = "";
    message.style.display = "block";
    message.className = "message";
    message.textContent = "Loading voting history...";

    try {

        const response = await fetch(
            `${API}/api/voters/${encodeURIComponent(voterId)}/voting-history`,
            {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                },
                cache: "no-store"
            }
        );

        const data = await response.json();

        console.log("Voting History Response:", data);

        if (!response.ok) {
            throw new Error(
                data.message ||
                data.error ||
                `HTTP ${response.status}`
            );
        }

        if (data.success !== true) {
            throw new Error(
                data.message || "Unable to load voting history."
            );
        }

        // GET CONSTITUENCY FROM BACKEND
        const constituency =
            data.constituency_name ||
            data.constituencyName ||
            "Not available";

        // DISPLAY VOTER DETAILS EVEN IF THERE ARE NO VOTES
        displayVoterInfo(constituency);

        // GET VOTING RECORDS
        const votes = Array.isArray(data.votes)
            ? data.votes
            : [];

        // NO VOTING RECORDS
        if (votes.length === 0) {
            displayEmptyHistory();
            return;
        }

        historyBody.innerHTML = "";

        // DISPLAY EACH VOTING RECORD
        votes.forEach((vote, index) => {

            const fields = [
                ["Vote ID", vote.vote_id ?? vote.voteId],
                [
                    "Election Name",
                    vote.election_name ?? vote.electionName
                ],
                [
                    "Candidate Name",
                    vote.candidate_name ??
                    vote.full_name ??
                    vote.candidateName
                ],
                [
                    "Election ID",
                    vote.election_id ?? vote.electionId
                ],
                [
                    "Voting Date",
                    formatDate(vote.voted_at ?? vote.votedAt)
                ],
                ["Status", "Recorded"]
            ];

            // CARD
            const card = document.createElement("div");
            card.className = "vote-history-card";

            // CARD HEADING
            const heading = document.createElement("div");
            heading.className = "vote-card-heading";

            const title = document.createElement("h3");
            title.textContent = `Voting Record #${index + 1}`;

            const badge = document.createElement("span");
            badge.className = "recorded-badge";
            badge.textContent = "Recorded";

            heading.appendChild(title);
            heading.appendChild(badge);

            // DETAILS TABLE
            const table = document.createElement("table");
            table.className = "vote-details-table";

            const thead = document.createElement("thead");

            const headerRow = document.createElement("tr");

            const fieldHeader = document.createElement("th");
            fieldHeader.textContent = "Field";

            const detailsHeader = document.createElement("th");
            detailsHeader.textContent = "Details";

            headerRow.appendChild(fieldHeader);
            headerRow.appendChild(detailsHeader);
            thead.appendChild(headerRow);

            const tbody = document.createElement("tbody");

            fields.forEach(([label, value]) => {

                const row = document.createElement("tr");

                const labelCell = document.createElement("td");
                const detailsCell = document.createElement("td");

                const strong = document.createElement("strong");
                strong.textContent = label;

                labelCell.appendChild(strong);
                detailsCell.textContent = value ?? "N/A";

                row.appendChild(labelCell);
                row.appendChild(detailsCell);

                tbody.appendChild(row);
            });

            table.appendChild(thead);
            table.appendChild(tbody);

            card.appendChild(heading);
            card.appendChild(table);

            historyBody.appendChild(card);
        });

        // HIDE LOADING MESSAGE
        message.style.display = "none";

    } catch (error) {

        console.error("Voting History Error:", error);

        message.style.display = "block";
        message.className = "message error";

        message.textContent =
            "Error loading voting history: " + error.message;
    }
}

// LOAD WHEN PAGE OPENS
document.addEventListener(
    "DOMContentLoaded",
    loadVotingHistory
);
