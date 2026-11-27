
"use strict";

const API = "http://127.0.0.1:8080";

document.addEventListener("DOMContentLoaded", initializeVoting);

let candidateId;
let electionId;
let voterId;
let constituencyId;

let candidateInfo;
let message;
let confirmButton;
let backButton;

let electionActive = false;
let voteInProgress = false;
let voteSubmitted = false;


// ==========================================
// READ VALUES FROM URL OR STORAGE
// ==========================================

function readValue(urlKey, storageKey) {

    const params = new URLSearchParams(window.location.search);
    const urlValue = params.get(urlKey);

    if (urlValue && urlValue !== "null") {
        return urlValue.trim();
    }

    return sessionStorage.getItem(storageKey) ||
           localStorage.getItem(storageKey);
}


// ==========================================
// VALIDATE ID
// ==========================================

function validId(value) {

    return value !== null &&
           /^[1-9]\d*$/.test(String(value).trim());
}


// ==========================================
// DISPLAY MESSAGE
// ==========================================

function showMessage(text, color = "red") {

    message.textContent = text;
    message.style.color = color;
}


// ==========================================
// INITIALIZE VOTING PAGE
// ==========================================

async function initializeVoting() {

    candidateInfo = document.getElementById("candidateInfo");
    message = document.getElementById("message");
    confirmButton = document.getElementById("confirmVoteBtn");
    backButton = document.getElementById("backBtn");

    if (!candidateInfo || !message ||
        !confirmButton || !backButton) {

        alert("Check the element IDs in vote.html.");
        return;
    }

    confirmButton.disabled = true;

    // BACK BUTTON
    backButton.addEventListener("click", function (event) {

        event.preventDefault();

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

    // READ DETAILS
    candidateId = readValue("candidateId", "selectedCandidateId");
    electionId = readValue("electionId", "selectedElectionId");
    voterId = readValue("voterId", "voterId");
    constituencyId = readValue(
        "constituencyId",
        "selectedConstituencyId"
    );

    const candidateName = readValue(
        "candidateName", "selectedCandidateName"
    );

    const partyName = readValue(
        "partyName", "selectedPartyName"
    );

    const partySymbol = readValue(
        "partySymbol", "selectedPartySymbol"
    );

    const constituencyName = readValue(
        "constituencyName", "selectedConstituencyName"
    );

    console.log("Candidate ID:", candidateId);
    console.log("Election ID:", electionId);
    console.log("Voter ID:", voterId);
    console.log("Constituency ID:", constituencyId);

    // VALIDATE DETAILS
    if (!validId(candidateId) ||
        !validId(electionId) ||
        !validId(voterId)) {

        candidateInfo.textContent =
            "Candidate, voter or election information is missing.";

        showMessage(
            "Please return and select your candidate again."
        );

        return;
    }

    // DISPLAY CANDIDATE
    candidateInfo.textContent =
        "Candidate Name: " + (candidateName || "Not available") +
        "\nParty: " + (partyName || "Not available") +
        "\nParty Symbol: " + (partySymbol || "Not available") +
        "\nCandidate ID: " + candidateId +
        "\nElection ID: " + electionId +
        "\nConstituency: " +
        (constituencyName || constituencyId || "Not available");

    confirmButton.addEventListener("click", submitVote);

    // CHECK ELECTION
    showMessage("Checking election status...", "#2563eb");

    electionActive = await checkElectionStatus();

    if (electionActive) {

        confirmButton.disabled = false;

        showMessage(
            "Election is ACTIVE. Verify your candidate before voting.",
            "green"
        );

    } else {

        confirmButton.disabled = true;
    }
}


// ==========================================
// CHECK ELECTION STATUS
// ==========================================

async function checkElectionStatus() {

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

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Unable to check election."
            );
        }

        const elections = Array.isArray(data)
            ? data
            : data.elections || data.data || [];

        const election = elections.find(item =>
            String(
                item.election_id ??
                item.electionId ??
                item.id
            ) === String(electionId)
        );

        if (!election) {

            showMessage("Selected election was not found.");
            return false;
        }

        const status = String(
            election.status ||
            election.election_status ||
            ""
        ).trim().toUpperCase();

        if (status !== "ACTIVE") {

            showMessage("Election is not active. Status: " + status);
            return false;
        }

        return true;

    } catch (error) {

        showMessage("Election check failed: " + error.message);
        console.error(error);

        return false;
    }
}


// ==========================================
// SUBMIT VOTE
// ==========================================

async function submitVote() {

    if (voteInProgress || voteSubmitted) {
        return;
    }

    if (!electionActive) {

        showMessage("Election is not active.");
        return;
    }

    if (!validId(candidateId) ||
        !validId(electionId) ||
        !validId(voterId)) {

        showMessage("Invalid voting information.");
        return;
    }

    const confirmed = window.confirm(
        "Are you sure you want to submit your vote? " +
        "You cannot change it afterwards."
    );

    if (!confirmed) {
        return;
    }

    voteInProgress = true;
    confirmButton.disabled = true;

    showMessage("Submitting your vote...", "#2563eb");

    try {

        const response = await fetch(
            API + "/api/votes/cast",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },

                body: JSON.stringify({
                    voterId: Number(voterId),
                    electionId: Number(electionId),
                    candidateId: Number(candidateId)
                })
            }
        );

        const data = await response.json();

        // ==================================
        // SUCCESSFUL VOTE
        // ==================================

        if (response.ok && data.success === true) {

            voteSubmitted = true;

            showMessage(
                "Your vote has been recorded successfully!",
                "green"
            );

            candidateInfo.textContent +=
                "\n\nVote Status: SUCCESSFULLY RECORDED";

            confirmButton.textContent = "Vote Submitted Successfully";

            clearSelectedCandidate();

            return;
        }

        // ==================================
        // DUPLICATE VOTE / CONFLICT
        // ==================================

        if (response.status === 409) {

            voteSubmitted = true;

            showMessage(
                "A vote has already been recorded for this voter " +
                "in this election, or the voting request is not eligible. " +
                "Do not submit again. Please check your recorded vote.",
                "#b45309"
            );

            confirmButton.textContent = "Voting Already Attempted";
            confirmButton.disabled = true;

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
            "Unable to confirm the vote result. Please check your recorded vote before trying again.",
            "#b45309"
        );

        confirmButton.disabled = true;

    } finally {

        voteInProgress = false;
    }
}


// ==========================================
// CLEAR SELECTED CANDIDATE INFORMATION
// ==========================================

function clearSelectedCandidate() {

    [
        "selectedCandidateId",
        "selectedCandidateName",
        "selectedPartyName",
        "selectedPartySymbol",
        "selectedConstituencyId",
        "selectedConstituencyName"
    ].forEach(key => {

        sessionStorage.removeItem(key);
        localStorage.removeItem(key);

    });
}
