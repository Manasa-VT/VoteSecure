
"use strict";

// ==========================================
// API CONFIGURATION
// ==========================================

const API = "http://127.0.0.1:8080";

document.addEventListener("DOMContentLoaded", loadCandidates);


// ==========================================
// STORAGE HELPERS
// ==========================================

function getStoredValue(key) {
    return sessionStorage.getItem(key) ||
           localStorage.getItem(key);
}

function getId(value) {
    return value !== null &&
           value !== undefined &&
           /^[1-9]\d*$/.test(String(value).trim());
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function isTrue(value) {
    return value === true ||
           value === 1 ||
           String(value).trim().toLowerCase() === "1" ||
           String(value).trim().toLowerCase() === "true";
}


// ==========================================
// CHECK CANDIDATE-SPECIFIC VOTING STATUS
// GET /api/votes/candidate-status?electionId=1
// ==========================================

async function checkCandidateVotingStatus(voterToken, electionId) {

    const response = await fetch(
        API + "/api/votes/candidate-status?electionId=" +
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

    const responseText = await response.text();

    let data;

    try {
        data = JSON.parse(responseText);
    } catch {
        throw new Error(
            "Invalid candidate voting status response from backend."
        );
    }

    if (!response.ok || data.success !== true) {
        throw new Error(
            data.message || "Unable to check candidate voting status."
        );
    }

    // Backend should return:
    // { success: true, voted_candidates: [42, 43] }

    const votedCandidates =
        data.voted_candidates ??
        data.votedCandidates ??
        data.candidate_ids ??
        data.candidateIds ??
        [];

    if (!Array.isArray(votedCandidates)) {
        throw new Error("Invalid candidate voting status received.");
    }

    // Store IDs as strings for reliable comparison.
    const votedCandidateIds = new Set(
        votedCandidates
            .map(item => {
                if (typeof item === "object" && item !== null) {
                    return String(
                        item.candidate_id ??
                        item.candidateId ??
                        item.id ??
                        ""
                    );
                }

                return String(item);
            })
            .filter(id => getId(id))
    );

    console.log(
        "CURRENT ELECTION:",
        electionId
    );

    console.log(
        "CANDIDATES ALREADY VOTED FOR:",
        Array.from(votedCandidateIds)
    );

    return votedCandidateIds;
}


// ==========================================
// LOAD CANDIDATES
// ==========================================

async function loadCandidates() {

    const candidateList =
        document.getElementById("candidateList");

    const message =
        document.getElementById("message");

    const heading =
        document.getElementById("candidateHeading");

    if (!candidateList || !message) {
        alert("Candidate page elements are missing.");
        return;
    }

    candidateList.innerHTML =
        '<p class="loading">Loading candidates...</p>';

    message.textContent = "";

    // ======================================
    // STEP 1: GET LOGIN TOKEN
    // ======================================

    const voterToken =
        getStoredValue("voterToken") ||
        getStoredValue("token");

    if (!voterToken) {

        candidateList.innerHTML = "";

        message.style.color = "#dc2626";
        message.textContent =
            "Your login session is missing. Please login again.";

        setTimeout(() => {
            window.location.replace("./login.html");
        }, 1500);

        return;
    }

    // ======================================
    // STEP 2: GET EXACT ELECTION ID
    // ======================================

    const params =
        new URLSearchParams(window.location.search);

    const electionId =
        params.get("electionId") ||
        getStoredValue("selectedElectionId");

    const constituencyId =
        getStoredValue("constituencyId") ||
        getStoredValue("selectedConstituencyId");

    if (!getId(electionId)) {

        candidateList.innerHTML = "";
        message.style.color = "#dc2626";
        message.textContent =
            "Invalid election information. Please return to Available Elections.";

        return;
    }

    if (!getId(constituencyId)) {

        candidateList.innerHTML = "";
        message.style.color = "#dc2626";
        message.textContent =
            "Your constituency information is missing. Please login again.";

        return;
    }

    // Use the URL election ID as the current election.
    const currentElectionId = String(electionId).trim();

    console.log("CURRENT ELECTION ID:", currentElectionId);
    console.log("CURRENT CONSTITUENCY ID:", constituencyId);

    sessionStorage.setItem(
        "selectedElectionId",
        currentElectionId
    );

    localStorage.setItem(
        "selectedElectionId",
        currentElectionId
    );

    if (heading) {
        heading.textContent = "Choose Your Candidate";
    }

    try {

        // ==================================
        // STEP 3: CHECK VOTER ELIGIBILITY
        // ==================================

        const eligibilityURL =
            API + "/api/voters/eligibility?electionId=" +
            encodeURIComponent(currentElectionId);

        const eligibilityResponse = await fetch(
            eligibilityURL,
            {
                method: "GET",
                headers: {
                    "Accept": "application/json",
                    "Authorization": "Bearer " + voterToken
                },
                cache: "no-store"
            }
        );

        const eligibilityText =
            await eligibilityResponse.text();

        let eligibility;

        try {
            eligibility = JSON.parse(eligibilityText);
        } catch {
            throw new Error(
                "Invalid eligibility response from backend."
            );
        }

        if (
            eligibilityResponse.status === 401 ||
            eligibilityResponse.status === 403
        ) {
            throw new Error(
                eligibility.message ||
                "Your login session has expired or you are not eligible."
            );
        }

        if (!eligibilityResponse.ok) {
            throw new Error(
                eligibility.message ||
                "Unable to verify voter eligibility."
            );
        }

        const responseElectionId =
            eligibility.electionId ??
            eligibility.election_id;

        if (
            responseElectionId !== undefined &&
            responseElectionId !== null &&
            String(responseElectionId) !== currentElectionId
        ) {
            throw new Error(
                "Eligibility information belongs to another election."
            );
        }

        // ==================================
        // STEP 4: CHECK CANDIDATE-SPECIFIC
        // VOTING STATUS
        // ==================================

        const votedCandidateIds =
            await checkCandidateVotingStatus(
                voterToken,
                currentElectionId
            );

        const hasAlreadyVotedForAnyCandidate =
            votedCandidateIds.size > 0;

        console.log(
            "VOTED CANDIDATE IDS:",
            Array.from(votedCandidateIds)
        );

        // If the voter has not voted for any candidate,
        // enforce the normal eligibility check.
        if (
            !hasAlreadyVotedForAnyCandidate &&
            !isTrue(eligibility.eligible)
        ) {

            candidateList.innerHTML = "";

            message.style.color = "#dc2626";

            message.textContent =
                eligibility.message ||
                "You are not eligible to vote in this election.";

            return;
        }

        // ==================================
        // STEP 5: LOAD CANDIDATES
        // ==================================

        const url =
            API +
            "/api/candidates?electionId=" +
            encodeURIComponent(currentElectionId) +
            "&constituencyId=" +
            encodeURIComponent(constituencyId);

        const response = await fetch(
            url,
            {
                method: "GET",
                headers: {
                    "Accept": "application/json",
                    "Authorization": "Bearer " + voterToken
                },
                cache: "no-store"
            }
        );

        const responseText =
            await response.text();

        let result;

        try {
            result = JSON.parse(responseText);
        } catch {
            throw new Error(
                "Backend returned an invalid candidate response."
            );
        }

        if (
            response.status === 401 ||
            response.status === 403
        ) {
            throw new Error(
                "Your login session has expired. Please login again."
            );
        }

        if (!response.ok || result.success === false) {
            throw new Error(
                result.message || "Unable to load candidates."
            );
        }

        const allCandidates = Array.isArray(result)
            ? result
            : Array.isArray(result.candidates)
                ? result.candidates
                : Array.isArray(result.data)
                    ? result.data
                    : [];

        // ==================================
        // STEP 6: FILTER CURRENT ELECTION
        // AND CONSTITUENCY
        // ==================================

        const candidates = allCandidates.filter(candidate => {

            const candidateElectionId =
                candidate.election_id ??
                candidate.electionId;

            const candidateConstituencyId =
                candidate.constituency_id ??
                candidate.constituencyId;

            return (
                String(candidateElectionId) === currentElectionId &&
                String(candidateConstituencyId) === String(constituencyId)
            );
        });

        if (candidates.length === 0) {

            candidateList.innerHTML = "";

            message.style.color = "#dc2626";
            message.textContent =
                "No candidates are registered for your constituency in this election.";

            return;
        }

        // ==================================
        // STEP 7: CREATE CANDIDATE TABLE
        // ==================================

        let table = `
            <table>
                <thead>
                    <tr>
                        <th>Candidate ID</th>
                        <th>Candidate Name</th>
                        <th>Party</th>
                        <th>Party Symbol</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
        `;

        candidates.forEach(candidate => {

            const id =
                candidate.candidate_id ??
                candidate.candidateId ??
                candidate.id;

            const name =
                candidate.candidate_name ??
                candidate.full_name ??
                candidate.fullName ??
                candidate.name ??
                "Candidate";

            const party =
                candidate.party_name ??
                candidate.partyName ??
                "Independent";

            const symbol =
                candidate.party_symbol ??
                candidate.partySymbol ??
                "Not available";

            const candidateConstituency =
                candidate.constituency_id ??
                candidate.constituencyId;

            const constituencyLabel =
                candidate.constituency_name ??
                candidate.constituencyName ??
                "";

            if (!getId(id)) {
                return;
            }

            // ==================================
            // STEP 8: INDIVIDUAL BUTTON STATUS
            // ==================================

            const candidateAlreadyVoted =
                votedCandidateIds.has(String(id));

            const buttonText = candidateAlreadyVoted
                ? "Already Voted"
                : "Cast Vote";

            const buttonDisabled = candidateAlreadyVoted
                ? "disabled"
                : "";

            const buttonStyle = candidateAlreadyVoted
                ? "background-color:#94a3b8;color:white;cursor:not-allowed;opacity:0.8;"
                : "background-color:#16a34a;color:white;cursor:pointer;opacity:1;";

            table += `
                <tr>
                    <td>${escapeHTML(id)}</td>
                    <td>${escapeHTML(name)}</td>
                    <td>${escapeHTML(party)}</td>
                    <td>${escapeHTML(symbol)}</td>
                    <td>
                        <button
                            type="button"
                            class="selectCandidateBtn"
                            data-id="${escapeHTML(id)}"
                            data-name="${escapeHTML(name)}"
                            data-party="${escapeHTML(party)}"
                            data-symbol="${escapeHTML(symbol)}"
                            data-constituency="${escapeHTML(candidateConstituency)}"
                            data-constituency-name="${escapeHTML(constituencyLabel)}"
                            ${buttonDisabled}
                            style="${buttonStyle}">
                            ${buttonText}
                        </button>
                    </td>
                </tr>
            `;
        });

        table += `
                </tbody>
            </table>
        `;

        candidateList.innerHTML = table;

        // ==================================
        // STEP 9: SELECT CANDIDATE
        // ==================================

        const buttons =
            candidateList.querySelectorAll(
                ".selectCandidateBtn"
            );

        buttons.forEach(button => {

            button.addEventListener("click", function() {

                const selectedId = this.dataset.id;

                // Block only if THIS candidate was already voted for.
                if (
                    votedCandidateIds.has(String(selectedId)) ||
                    this.disabled
                ) {
                    return;
                }

                if (!getId(selectedId)) {

                    message.style.color = "#dc2626";
                    message.textContent = "Invalid candidate ID.";

                    return;
                }

                const selectedConstituency =
                    this.dataset.constituency;

                if (!getId(selectedConstituency)) {

                    message.style.color = "#dc2626";
                    message.textContent =
                        "Invalid candidate constituency.";

                    return;
                }

                const selectedName = this.dataset.name;
                const selectedParty = this.dataset.party;
                const selectedSymbol = this.dataset.symbol;

                const selectedConstituencyName =
                    this.dataset.constituencyName;

                const values = {
                    selectedCandidateId: selectedId,
                    selectedCandidateName: selectedName,
                    selectedPartyName: selectedParty,
                    selectedPartySymbol: selectedSymbol,
                    selectedElectionId: currentElectionId,
                    selectedConstituencyId: selectedConstituency,
                    selectedConstituencyName: selectedConstituencyName
                };

                Object.entries(values).forEach(([key, value]) => {

                    sessionStorage.setItem(key, String(value));
                    localStorage.setItem(key, String(value));

                });

                const query = new URLSearchParams({

                    candidateId: selectedId,
                    electionId: currentElectionId,
                    constituencyId: selectedConstituency,
                    candidateName: selectedName,
                    partyName: selectedParty,
                    partySymbol: selectedSymbol,
                    constituencyName: selectedConstituencyName

                });

                window.location.href =
                    "vote.html?" + query.toString();

            });

        });

        // ==================================
        // STEP 10: DISPLAY STATUS MESSAGE
        // ==================================

        const availableButtons = Array.from(buttons).filter(
            button => !button.disabled
        );

        if (availableButtons.length === 0) {

            message.style.color = "#b45309";

            message.textContent =
                "You have already voted for all candidates in this election.";

        } else if (votedCandidateIds.size > 0) {

            message.style.color = "#b45309";

            message.textContent =
                "Your previous vote is recorded. You can still vote for another candidate.";

        } else {

            message.style.color = "green";

            message.textContent =
                buttons.length +
                " candidate(s) loaded successfully. You can cast your vote.";

        }

    } catch (error) {

        console.error("Candidate loading error:", error);

        candidateList.innerHTML = "";

        message.style.color = "#dc2626";
        message.textContent = error.message;

        if (
            error.message.toLowerCase().includes("session has expired")
        ) {
            setTimeout(() => {
                window.location.replace("./login.html");
            }, 1500);
        }
    }
}
