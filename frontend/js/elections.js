
"use strict";

const API = "http://127.0.0.1:8080";

document.addEventListener("DOMContentLoaded", loadElections);


// ==========================================
// STORAGE HELPER
// ==========================================

function getStoredValue(key) {
    return sessionStorage.getItem(key) ||
           localStorage.getItem(key);
}

function validId(value) {
    return value !== null &&
           /^[1-9]\d*$/.test(String(value).trim());
}


// ==========================================
// LOAD ELECTIONS
// ==========================================

async function loadElections() {

    const electionList =
        document.getElementById("electionList");

    const message =
        document.getElementById("message");

    if (!electionList) {
        console.error("electionList element not found.");
        return;
    }

    electionList.innerHTML =
        '<p class="loading-message">Checking available elections...</p>';

    if (message) message.textContent = "";

    // GET CURRENT LOGGED-IN VOTER
    const voterId = getStoredValue("voterId");

    const constituencyId =
        sessionStorage.getItem("constituencyId");

    if (!validId(voterId) ||
        !validId(constituencyId) ||
        getStoredValue("accountRole") !== "voter") {

        electionList.innerHTML = "";

        if (message) {
            message.textContent =
                "Your voter session is missing. Please log in again.";
        }

        return;
    }

    try {

        // ==================================
        // FETCH ALL ELECTIONS
        // ==================================

        const response = await fetch(
            API + "/api/elections",
            {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                },
                cache: "no-store"
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to load elections."
            );
        }

        const elections = Array.isArray(data)
            ? data
            : data.elections || data.data || [];

        if (!Array.isArray(elections)) {
            throw new Error("Invalid election data received.");
        }

        electionList.innerHTML = "";

        // ==================================
        // CHECK EACH ACTIVE ELECTION
        // ==================================

        let availableCount = 0;

        for (const election of elections) {

            const id =
                election.election_id ??
                election.electionId ??
                election.id;

            if (!validId(id)) {
                continue;
            }

            const status = String(
                election.status ||
                election.election_status ||
                "UNKNOWN"
            ).trim().toUpperCase();

            // Only ACTIVE elections
            if (status !== "ACTIVE") {
                continue;
            }

            // ==================================
            // CHECK CANDIDATES FOR THIS VOTER
            // ==================================

            const candidateResponse = await fetch(
                API +
                "/api/candidates?electionId=" +
                encodeURIComponent(id) +
                "&constituencyId=" +
                encodeURIComponent(constituencyId),
                {
                    method: "GET",
                    headers: {
                        "Accept": "application/json"
                    },
                    cache: "no-store"
                }
            );

            if (!candidateResponse.ok) {
                console.warn(
                    "Could not check candidates for election:",
                    id
                );
                continue;
            }

            const candidateData =
                await candidateResponse.json();

            const candidates = Array.isArray(candidateData)
                ? candidateData
                : candidateData.candidates ||
                  candidateData.data || [];

            // Do not display elections without candidates
            if (
                candidateData.success === false ||
                !Array.isArray(candidates) ||
                candidates.length === 0
            ) {
                continue;
            }

            // ==================================
            // CREATE ELECTION CARD
            // ==================================

            availableCount++;

            const card = document.createElement("div");
            card.className = "election-card";

            const title = document.createElement("h3");

            title.textContent =
                election.election_name ||
                election.electionName ||
                "Untitled Election";

            const idText = document.createElement("p");

            idText.textContent =
                "Election ID: " + id;

            const statusText = document.createElement("p");

            statusText.textContent =
                "Status: " + status;

            const candidateText =
                document.createElement("p");

            candidateText.textContent =
                candidates.length +
                " candidate(s) available for your constituency";

            const button = document.createElement("button");

            button.type = "button";
            button.className = "view-candidates-btn";
            button.textContent = "View Candidates";

            button.addEventListener("click", function () {

                // Save only the selected election
                sessionStorage.setItem(
                    "selectedElectionId",
                    String(id)
                );

                sessionStorage.setItem(
                    "selectedElectionName",
                    title.textContent
                );

                // Clear previous candidate selection
                [
                    "selectedCandidateId",
                    "selectedCandidateName",
                    "selectedPartyName",
                    "selectedPartySymbol"
                ].forEach(key => {
                    sessionStorage.removeItem(key);
                    localStorage.removeItem(key);
                });

                window.location.href =
                    "candidates.html?electionId=" +
                    encodeURIComponent(id);
            });

            card.appendChild(title);
            card.appendChild(idText);
            card.appendChild(statusText);
            card.appendChild(candidateText);
            card.appendChild(button);

            electionList.appendChild(card);
        }

        // ==================================
        // NO AVAILABLE ELECTIONS
        // ==================================

        if (availableCount === 0) {

            electionList.innerHTML =
                '<p class="empty-message">' +
                'No active elections currently have candidates ' +
                'registered for your constituency.' +
                '</p>';
        }

    } catch (error) {

        console.error(
            "Election loading error:",
            error
        );

        electionList.innerHTML =
            '<p class="empty-message">' +
            'Unable to load available elections.' +
            '</p>';

        if (message) {
            message.textContent = error.message;
        }
    }
}
