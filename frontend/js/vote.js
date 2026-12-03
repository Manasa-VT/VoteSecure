
"use strict";

// ==========================================
// VOTESECURE - SECURE VOTING JAVASCRIPT
// ==========================================

const API = "http://127.0.0.1:8080";

let candidateId = null;
let electionId = null;
let voterToken = null;

let candidateInfo = null;
let voterInfo = null;
let message = null;
let confirmButton = null;
let backButton = null;

let electionActive = false;
let voteInProgress = false;
let voteSubmitted = false;


// ==========================================
// PAGE INITIALIZATION
// ==========================================

document.addEventListener("DOMContentLoaded", initializeVoting);


// ==========================================
// READ VALUES FROM URL OR STORAGE
// ==========================================

function readValue(urlKey, storageKey) {
    const params = new URLSearchParams(window.location.search);
    const urlValue = params.get(urlKey);

    if (urlValue && urlValue !== "null" &&
        urlValue !== "undefined") {
        return urlValue.trim();
    }

    const sessionValue = sessionStorage.getItem(storageKey);

    if (sessionValue && sessionValue !== "null" &&
        sessionValue !== "undefined") {
        return sessionValue.trim();
    }

    const localValue = localStorage.getItem(storageKey);

    if (localValue && localValue !== "null" &&
        localValue !== "undefined") {
        return localValue.trim();
    }

    return null;
}


// ==========================================
// GET STORED VALUE
// ==========================================

function getStoredValue(key) {
    return sessionStorage.getItem(key) ||
           localStorage.getItem(key);
}


// ==========================================
// VALIDATE ID
// ==========================================

function validId(value) {
    return value !== null &&
        value !== undefined &&
        /^[1-9]\d*$/.test(String(value).trim());
}


// ==========================================
// DISPLAY MESSAGE
// ==========================================

function showMessage(text, color = "#dc2626") {
    if (!message) return;

    message.textContent = text;
    message.style.color = color;
}


// ==========================================
// READ JSON RESPONSE
// ==========================================

async function readJson(response) {
    const responseText = await response.text();

    try {
        return responseText ? JSON.parse(responseText) : {};
    } catch {
        throw new Error("Server returned an invalid response.");
    }
}


// ==========================================
// DISPLAY VOTER INFORMATION
// ==========================================

function displayVoterInformation(data) {
    if (!voterInfo) return;

    voterInfo.textContent =
        "Voter Name: " + (data.voterName || "Not available") +
        "\nVoter ID: " + (data.voterId || "Not available") +
        "\nDistrict: " + (data.districtName || "Not available") +
        "\nConstituency: " +
        (data.constituencyName || "Not available") +
        "\nElection: " + (data.electionName || "Not available") +
        "\nElection ID: " + (data.electionId || electionId);
}


// ==========================================
// HANDLE EXPIRED SESSION
// ==========================================

function handleExpiredSession() {
    sessionStorage.removeItem("voterToken");
    localStorage.removeItem("voterToken");

    electionActive = false;

    if (confirmButton) {
        confirmButton.disabled = true;
    }

    showMessage(
        "Your voter session is invalid or expired. Please login again."
    );

    setTimeout(() => {
        window.location.replace("./login.html");
    }, 1500);
}


// ==========================================
// INITIALIZE VOTING PAGE
// ==========================================

async function initializeVoting() {
    candidateInfo = document.getElementById("candidateInfo");
    voterInfo = document.getElementById("voterInfo");
    message = document.getElementById("message");
    confirmButton = document.getElementById("confirmVoteBtn");
    backButton = document.getElementById("backBtn");

    if (!candidateInfo || !voterInfo || !message ||
        !confirmButton || !backButton) {
        alert("Required elements are missing in vote.html.");
        return;
    }

    confirmButton.disabled = true;

    voterInfo.textContent = "Loading voter information...";
    candidateInfo.textContent = "Loading candidate information...";

    voterToken = getStoredValue("voterToken");

    if (!voterToken) {
        voterInfo.textContent = "Voter information is unavailable.";
        candidateInfo.textContent = "Your voter session is missing.";

        showMessage("Please login again.");

        setTimeout(() => {
            window.location.replace("./login.html");
        }, 1500);

        return;
    }

    // BACK BUTTON

    backButton.addEventListener("click", function () {
        const savedElectionId =
            electionId ||
            sessionStorage.getItem("selectedElectionId") ||
            localStorage.getItem("selectedElectionId");

        if (validId(savedElectionId)) {
            window.location.href =
                "candidates.html?electionId=" +
                encodeURIComponent(savedElectionId);
        } else {
            window.location.href = "elections.html";
        }
    });

    // READ SELECTED CANDIDATE

    candidateId = readValue(
        "candidateId",
        "selectedCandidateId"
    );

    electionId = readValue(
        "electionId",
        "selectedElectionId"
    );

    const candidateName = readValue(
        "candidateName",
        "selectedCandidateName"
    );

    const partyName = readValue(
        "partyName",
        "selectedPartyName"
    );

    const partySymbol = readValue(
        "partySymbol",
        "selectedPartySymbol"
    );

    const constituencyName = readValue(
        "constituencyName",
        "selectedConstituencyName"
    );

    console.log("Candidate ID:", candidateId);
    console.log("Election ID:", electionId);

    // VALIDATE IDS

    if (!validId(candidateId) || !validId(electionId)) {
        candidateInfo.textContent =
            "Candidate or election information is missing.";

        voterInfo.textContent =
            "Unable to verify voter information.";

        showMessage(
            "Return to the candidates page and select a candidate again."
        );

        return;
    }

    // DISPLAY CANDIDATE DETAILS

    candidateInfo.textContent =
        "Candidate Name: " + (candidateName || "Not available") +
        "\nParty: " + (partyName || "Not available") +
        "\nParty Symbol: " + (partySymbol || "Not available") +
        "\nCandidate ID: " + candidateId +
        "\nElection ID: " + electionId +
        "\nConstituency: " +
        (constituencyName || "Not available");

    confirmButton.addEventListener("click", submitVote);

    // USE BACKEND ELIGIBILITY AS THE AUTHORITATIVE CHECK.
    // Do not block using a separate election-list lookup.

    showMessage("Verifying your voter details and election...", "#2563eb");

    const eligible = await checkVoterEligibility();

    if (!eligible) {
        electionActive = false;
        confirmButton.disabled = true;
        return;
    }

    electionActive = true;
    confirmButton.disabled = false;

    showMessage(
        "You are eligible to vote. Please verify your candidate.",
        "#15803d"
    );
}


// ==========================================
// CHECK VOTER ELIGIBILITY
// GET /api/voters/eligibility
// ==========================================

async function checkVoterEligibility() {
    try {
        const response = await fetch(
            API + "/api/voters/eligibility?electionId=" +
            encodeURIComponent(electionId),
            {
                method: "GET",
                headers: {
                    "Authorization": "Bearer " + voterToken,
                    "Accept": "application/json"
                },
                cache: "no-store"
            }
        );

        const data = await readJson(response);

        console.log("Eligibility response:", data);

        if (response.status === 401) {
            handleExpiredSession();
            return false;
        }

        // Display voter details whenever the backend provides them.

        if (data.voterId !== undefined) {
            displayVoterInformation(data);
        }

        if (!response.ok) {
            if (response.status === 403) {
                showMessage(
                    data.message || "You are not eligible to vote."
                );
                return false;
            }

            throw new Error(
                data.message || "Eligibility verification failed."
            );
        }

        // CHECK ALREADY VOTED

        const alreadyVoted =
            data.alreadyVoted === true ||
            data.alreadyVoted === 1 ||
            data.alreadyVoted === "1" ||
            data.already_voted === true ||
            data.already_voted === 1 ||
            data.already_voted === "1";

        if (alreadyVoted) {
            voteSubmitted = true;
            electionActive = false;

            confirmButton.disabled = true;
            confirmButton.textContent = "Already Voted";

            showMessage(
                "You have already voted in this election. You cannot vote again.",
                "#b45309"
            );

            return false;
        }

        // CHECK ELECTION ID

        if (
            data.electionId !== undefined &&
            String(data.electionId) !== String(electionId)
        ) {
            showMessage(
                "The server returned a different election. Please select the candidate again."
            );

            return false;
        }

        // CHECK ELIGIBILITY

        if (data.eligible !== true) {
            showMessage(
                data.message || "You are not eligible to vote."
            );

            return false;
        }

        return true;

    } catch (error) {
        console.error("Eligibility error:", error);

        showMessage(
            "Eligibility check failed: " + error.message
        );

        return false;
    }
}


// ==========================================
// SUBMIT SECURE VOTE
// POST /api/votes/cast
// ==========================================

async function submitVote() {
    if (voteInProgress || voteSubmitted) {
        return;
    }

    if (!electionActive) {
        showMessage(
            "You are not currently eligible to submit a vote."
        );
        return;
    }

    if (!validId(candidateId) || !validId(electionId)) {
        showMessage("Invalid candidate or election information.");
        return;
    }

    const confirmed = window.confirm(
        "Are you sure you want to submit your vote? " +
        "You cannot change it afterwards."
    );

    if (!confirmed) return;

    voteInProgress = true;
    confirmButton.disabled = true;

    showMessage("Rechecking your eligibility...", "#2563eb");

    try {
        // RECHECK ELIGIBILITY BEFORE SUBMISSION

        const eligible = await checkVoterEligibility();

        if (!eligible) {
            electionActive = false;
            confirmButton.disabled = true;
            return;
        }

        showMessage("Submitting your vote...", "#2563eb");

        // SUBMIT VOTE

        const response = await fetch(
            API + "/api/votes/cast",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                    "Authorization": "Bearer " + voterToken
                },
                body: JSON.stringify({
                    electionId: Number(electionId),
                    candidateId: Number(candidateId)
                })
            }
        );

        const data = await readJson(response);

        console.log("Vote submission response:", data);

        // SUCCESS

        if (response.ok && data.success === true) {
            voteSubmitted = true;
            electionActive = false;

            showMessage(
                "Your vote has been recorded successfully!",
                "#15803d"
            );

            candidateInfo.textContent +=
                "\n\nVote Status: SUCCESSFULLY RECORDED";

            confirmButton.textContent =
                "Vote Submitted Successfully";

            confirmButton.disabled = true;

            clearSelectedCandidate();

            return;
        }

        // DUPLICATE VOTE

        if (response.status === 409) {
            voteSubmitted = true;
            electionActive = false;

            showMessage(
                data.message ||
                "You have already voted in this election.",
                "#b45309"
            );

            confirmButton.textContent = "Already Voted";
            confirmButton.disabled = true;

            return;
        }

        // EXPIRED SESSION

        if (response.status === 401 ||
            response.status === 403) {
            handleExpiredSession();
            return;
        }

        throw new Error(
            data.message ||
            data.error ||
            "Vote submission failed."
        );

    } catch (error) {
        console.error("Voting error:", error);

        showMessage(
            error.message +
            " Please check your voting history before trying again.",
            "#b45309"
        );

    } finally {
        voteInProgress = false;

        if (!voteSubmitted &&
            getStoredValue("voterToken")) {
            confirmButton.disabled = !electionActive;
        }
    }
}


// ==========================================
// CLEAR SELECTED CANDIDATE INFORMATION
// ==========================================

function clearSelectedCandidate() {
    const keys = [
        "selectedCandidateId",
        "selectedCandidateName",
        "selectedPartyName",
        "selectedPartySymbol",
        "selectedConstituencyId",
        "selectedConstituencyName"
    ];

    keys.forEach(key => {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
    });
}
