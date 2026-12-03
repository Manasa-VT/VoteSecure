
"use strict";

// ==========================================
// API CONFIGURATION
// ==========================================

const API = "http://127.0.0.1:8080";

document.addEventListener("DOMContentLoaded", loadElections);


// ==========================================
// STORAGE HELPERS
// ==========================================

function getStoredValue(key) {
    return sessionStorage.getItem(key) ||
           localStorage.getItem(key);
}

function validId(value) {
    return value !== null &&
           value !== undefined &&
           /^[1-9]\d*$/.test(String(value).trim());
}

function getVoterToken() {
    return getStoredValue("voterToken") ||
           getStoredValue("token") || "";
}

function isTrue(value) {
    return value === true ||
           value === 1 ||
           String(value).trim().toLowerCase() === "1" ||
           String(value).trim().toLowerCase() === "true";
}

async function readJSON(response, errorMessage) {
    const text = await response.text();

    try {
        return JSON.parse(text);
    } catch {
        throw new Error(errorMessage);
    }
}


// ==========================================
// FETCH VOTING STATUS
// ==========================================

async function getVotingStatuses(voterToken) {

    const response = await fetch(
        API + "/api/votes/status",
        {
            method: "GET",
            headers: {
                "Accept": "application/json",
                "Authorization": "Bearer " + voterToken
            },
            cache: "no-store"
        }
    );

    const data = await readJSON(
        response,
        "Invalid voting status response."
    );

    if (!response.ok || data.success !== true) {
        throw new Error(
            data.message || "Unable to check voting status."
        );
    }

    if (!Array.isArray(data.votes)) {
        throw new Error("Voting status list is missing.");
    }

    const statusMap = new Map();

    data.votes.forEach(vote => {

        const electionId =
            vote.election_id ??
            vote.electionId ??
            vote.electionID;

        if (!validId(electionId)) return;

        statusMap.set(
            String(electionId),
            isTrue(vote.has_voted)
        );
    });

    return statusMap;
}


// ==========================================
// CHECK ELECTION ELIGIBILITY
// ==========================================

async function checkElectionEligibility(
    voterToken,
    electionId
) {

    const response = await fetch(
        API +
        "/api/voters/eligibility?electionId=" +
        encodeURIComponent(electionId),
        {
            method: "GET",
            headers: {
                "Accept": "application/json",
                "Authorization": "Bearer " + voterToken
            },
            cache: "no-store"
        }
    );

    const data = await readJSON(
        response,
        "Invalid eligibility response."
    );

    if (!response.ok) {
        throw new Error(
            data.message ||
            "Unable to verify election eligibility."
        );
    }

    const responseElectionId =
        data.electionId ?? data.election_id;

    if (
        responseElectionId !== undefined &&
        responseElectionId !== null &&
        String(responseElectionId) !== String(electionId)
    ) {
        throw new Error(
            "Eligibility response belongs to another election."
        );
    }

    return {
        eligible: isTrue(data.eligible),

        alreadyVoted: isTrue(
            data.alreadyVoted ??
            data.already_voted
        )
    };
}


// ==========================================
// FETCH CANDIDATES
// ==========================================

async function getElectionCandidates(
    electionId,
    constituencyId
) {

    if (!validId(constituencyId)) {
        return [];
    }

    const response = await fetch(
        API +
        "/api/candidates?electionId=" +
        encodeURIComponent(electionId) +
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

    if (!response.ok) {
        throw new Error(
            "Unable to load candidates for election " +
            electionId
        );
    }

    const data = await readJSON(
        response,
        "Invalid candidate response."
    );

    if (data.success === false) {
        throw new Error(
            data.message || "Candidate loading failed."
        );
    }

    const candidates = Array.isArray(data)
        ? data
        : Array.isArray(data.candidates)
            ? data.candidates
            : Array.isArray(data.data)
                ? data.data
                : [];

    return candidates;
}


// ==========================================
// SAVE SELECTED ELECTION
// ==========================================

function saveSelectedElection(
    electionId,
    electionName,
    constituencyId
) {

    sessionStorage.setItem(
        "selectedElectionId",
        String(electionId)
    );

    localStorage.setItem(
        "selectedElectionId",
        String(electionId)
    );

    sessionStorage.setItem(
        "selectedElectionName",
        electionName
    );

    localStorage.setItem(
        "selectedElectionName",
        electionName
    );

    sessionStorage.setItem(
        "constituencyId",
        String(constituencyId)
    );

    sessionStorage.setItem(
        "selectedConstituencyId",
        String(constituencyId)
    );

    localStorage.setItem(
        "constituencyId",
        String(constituencyId)
    );

    localStorage.setItem(
        "selectedConstituencyId",
        String(constituencyId)
    );

    [
        "selectedCandidateId",
        "selectedCandidateName",
        "selectedPartyName",
        "selectedPartySymbol",
        "selectedConstituencyName"
    ].forEach(key => {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
    });
}


// ==========================================
// CREATE BUTTON
// ==========================================

function createElectionButton(
    electionId,
    electionName,
    constituencyId,
    status,
    hasVoted,
    eligible,
    loginRequired
) {

    const button = document.createElement("button");

    button.type = "button";
    button.className = "view-btn view-candidates-btn";

    button.style.width = "100%";
    button.style.marginTop = "auto";
    button.style.padding = "12px";
    button.style.border = "none";
    button.style.borderRadius = "25px";
    button.style.fontWeight = "bold";
    button.style.cursor = "pointer";

    // COMPLETED ELECTION

    if (status === "COMPLETED") {

        button.textContent = "Election Completed";
        button.disabled = true;

        button.style.background = "#b8bec7";
        button.style.color = "#4b5563";

        return button;
    }

    // UPCOMING ELECTION

    if (status === "UPCOMING") {

        button.textContent = "Voting Not Started";
        button.disabled = true;

        button.style.background = "#b8bec7";
        button.style.color = "#4b5563";

        return button;
    }

    // UNKNOWN STATUS

    if (status !== "ACTIVE") {

        button.textContent = "Voting Unavailable";
        button.disabled = true;

        button.style.background = "#b8bec7";
        button.style.color = "#4b5563";

        return button;
    }

    // LOGIN REQUIRED

    if (loginRequired) {

        button.textContent = "Login to Vote";

        button.style.background = "#198754";
        button.style.color = "#ffffff";

        button.addEventListener("click", function () {
            window.location.href = "login.html";
        });

        return button;
    }

    // ALREADY VOTED

    if (hasVoted) {

        button.textContent = "Already Voted";
        button.disabled = true;

        button.style.background = "#b8bec7";
        button.style.color = "#4b5563";

        return button;
    }

    // NOT ELIGIBLE

    if (eligible === false) {

        button.textContent = "Not Eligible";
        button.disabled = true;

        button.style.background = "#b8bec7";
        button.style.color = "#4b5563";

        return button;
    }

    // ELIGIBILITY CHECK FAILED

    if (eligible === null) {

        button.textContent = "Eligibility Unavailable";
        button.disabled = true;

        button.style.background = "#b8bec7";
        button.style.color = "#4b5563";

        return button;
    }

    // NO CONSTITUENCY

    if (!validId(constituencyId)) {

        button.textContent = "Constituency Unavailable";
        button.disabled = true;

        button.style.background = "#b8bec7";
        button.style.color = "#4b5563";

        return button;
    }

    // ACTIVE AND ELIGIBLE

    button.textContent = "View Candidates";

    button.style.background = "#198754";
    button.style.color = "#ffffff";

    button.addEventListener("click", function () {

        saveSelectedElection(
            electionId,
            electionName,
            constituencyId
        );

        window.location.href =
            "candidates.html?electionId=" +
            encodeURIComponent(electionId) +
            "&refresh=" + Date.now();
    });

    return button;
}


// ==========================================
// CREATE ELECTION CARD
// ==========================================

function createElectionCard(
    election,
    electionId,
    status,
    constituencyId,
    candidateCount,
    hasVoted,
    eligible,
    loginRequired
) {

    const card = document.createElement("div");

    card.className = "election-card";

    const electionName =
        election.election_name ||
        election.electionName ||
        election.name ||
        "Untitled Election";

    const title = document.createElement("h3");
    title.textContent = electionName;

    const idText = document.createElement("p");
    idText.textContent = "Election ID: " + electionId;

    const district =
        election.district_name ||
        election.districtName ||
        election.district ||
        "";

    const districtText = document.createElement("p");

    if (district) {
        districtText.textContent = "District: " + district;
    }

    const startDate =
        election.start_date ||
        election.startDate ||
        election.start_datetime ||
        election.startDateTime ||
        "";

    const endDate =
        election.end_date ||
        election.endDate ||
        election.end_datetime ||
        election.endDateTime ||
        "";

    const startText = document.createElement("p");

    startText.textContent = startDate
        ? "Start Date: " + String(startDate).replace("T", " ")
        : "Start Date: Not specified";

    const endText = document.createElement("p");

    endText.textContent = endDate
        ? "End Date: " + String(endDate).replace("T", " ")
        : "End Date: Not specified";

    const statusText = document.createElement("span");

    statusText.className =
        "status " +
        status.toLowerCase();

    statusText.textContent = status;

    const candidateText = document.createElement("p");

    if (candidateCount === null) {
        candidateText.textContent =
            validId(constituencyId)
                ? "Candidate information currently unavailable."
                : "Log in to view constituency candidates.";
    } else {
        candidateText.textContent =
            candidateCount +
            " candidate(s) available for your constituency.";
    }

    const hasVotedText = document.createElement("p");

    if (status === "ACTIVE" && hasVoted) {
        hasVotedText.textContent =
            "Your vote has already been recorded.";
    }

    const button = createElectionButton(
        electionId,
        electionName,
        constituencyId,
        status,
        hasVoted,
        eligible,
        loginRequired
    );

    card.appendChild(title);
    card.appendChild(idText);

    if (district) {
        card.appendChild(districtText);
    }

    card.appendChild(startText);
    card.appendChild(endText);
    card.appendChild(statusText);
    card.appendChild(candidateText);

    if (hasVotedText.textContent) {
        card.appendChild(hasVotedText);
    }

    card.appendChild(button);

    return card;
}


// ==========================================
// LOAD ALL ELECTIONS
// ==========================================

async function loadElections() {

    const electionList =
        document.getElementById("electionList");

    const message =
        document.getElementById("message");

    if (!electionList) {
        console.error("Election list element not found.");
        return;
    }

    electionList.innerHTML =
        '<p class="loading">Loading all elections...</p>';

    if (message) {
        message.textContent = "";
    }

    const constituencyId =
        getStoredValue("constituencyId") ||
        getStoredValue("selectedConstituencyId");

    const voterToken = getVoterToken();

    const loginRequired = !voterToken;

    let votedElectionIds = new Map();

    // ======================================
    // STEP 1: FETCH ALL ELECTIONS
    // ======================================

    try {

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

        const data = await readJSON(
            response,
            "Invalid election response."
        );

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to load elections."
            );
        }

        const elections = Array.isArray(data)
            ? data
            : Array.isArray(data.elections)
                ? data.elections
                : Array.isArray(data.data)
                    ? data.data
                    : [];

        if (!Array.isArray(elections)) {
            throw new Error("Invalid election data received.");
        }

        // ======================================
        // STEP 2: GET VOTING STATUS
        // ======================================

        if (voterToken) {

            try {

                votedElectionIds =
                    await getVotingStatuses(voterToken);

            } catch (error) {

                console.warn(
                    "Voting status unavailable:",
                    error.message
                );
            }
        }

        // ======================================
        // STEP 3: DISPLAY ALL ELECTIONS
        // ======================================

        electionList.innerHTML = "";

        if (elections.length === 0) {

            electionList.innerHTML =
                '<p class="loading">No elections found in the database.</p>';

            return;
        }

        let displayedCount = 0;

        let activeCount = 0;
        let upcomingCount = 0;
        let completedCount = 0;

        for (const election of elections) {

            const id =
                election.election_id ??
                election.electionId ??
                election.id;

            if (!validId(id)) {
                console.warn("Skipping invalid election:", election);
                continue;
            }

            const electionId = String(id).trim();

            const status = String(
                election.status ||
                election.election_status ||
                "UNKNOWN"
            ).trim().toUpperCase();

            const electionName =
                election.election_name ||
                election.electionName ||
                election.name ||
                "Untitled Election";

            // IMPORTANT:
            // DO NOT SKIP UPCOMING OR COMPLETED ELECTIONS.

            if (status === "ACTIVE") activeCount++;
            else if (status === "UPCOMING") upcomingCount++;
            else if (status === "COMPLETED") completedCount++;

            // ==================================
            // STEP 4: CHECK CANDIDATES
            // CANDIDATE ERRORS MUST NOT HIDE
            // THE ELECTION.
            // ==================================

            let candidateCount = null;

            if (validId(constituencyId)) {

                try {

                    const candidates =
                        await getElectionCandidates(
                            electionId,
                            constituencyId
                        );

                    candidateCount = candidates.length;

                } catch (error) {

                    console.warn(
                        "Candidate loading failed for election",
                        electionId,
                        error.message
                    );

                    candidateCount = null;
                }
            }

            // ==================================
            // STEP 5: CHECK VOTING ELIGIBILITY
            // ONLY FOR ACTIVE ELECTIONS.
            // ==================================

            let eligible = null;

            let hasVoted =
                votedElectionIds.get(electionId) === true;

            if (
                status === "ACTIVE" &&
                voterToken &&
                validId(constituencyId)
            ) {

                try {

                    const eligibility =
                        await checkElectionEligibility(
                            voterToken,
                            electionId
                        );

                    eligible = eligibility.eligible;

                    if (eligibility.alreadyVoted) {
                        hasVoted = true;
                    }

                } catch (error) {

                    console.warn(
                        "Eligibility check failed for election",
                        electionId,
                        error.message
                    );

                    eligible = null;
                }
            }

            // ==================================
            // STEP 6: CREATE CARD
            // ==================================

            const card = createElectionCard(
                election,
                electionId,
                status,
                constituencyId,
                candidateCount,
                hasVoted,
                eligible,
                loginRequired
            );

            electionList.appendChild(card);

            displayedCount++;

            console.log(
                "Election displayed:",
                electionId,
                electionName,
                status
            );
        }

        // ======================================
        // STEP 7: DISPLAY SUMMARY
        // ======================================

        if (displayedCount === 0) {

            electionList.innerHTML =
                '<p class="loading">No valid elections were returned by the server.</p>';

        }

        if (message) {

            message.textContent =
                "Total Elections: " + displayedCount +
                " | Active: " + activeCount +
                " | Upcoming: " + upcomingCount +
                " | Completed: " + completedCount;
        }

        console.log("================================");
        console.log("ALL ELECTIONS LOADED");
        console.log("Total:", displayedCount);
        console.log("Active:", activeCount);
        console.log("Upcoming:", upcomingCount);
        console.log("Completed:", completedCount);
        console.log("================================");

    } catch (error) {

        console.error(
            "Election loading error:",
            error
        );

        electionList.innerHTML =
            '<p class="loading">Unable to load available elections.</p>';

        if (message) {
            message.textContent = error.message;
        }
    }
}
