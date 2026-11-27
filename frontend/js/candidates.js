
"use strict";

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

    // GET ELECTION ID
    const params = new URLSearchParams(
        window.location.search
    );

    const electionId =
        params.get("electionId") ||
        getStoredValue("selectedElectionId") ||
        getStoredValue("electionId");

    // GET LOGGED-IN VOTER DETAILS
    const voterId = getStoredValue("voterId");

    const constituencyId =
        getStoredValue("constituencyId") ||
        getStoredValue("selectedConstituencyId");

    console.log("========== CANDIDATE SEARCH ==========");
    console.log("Election ID:", electionId);
    console.log("Voter ID:", voterId);
    console.log("Constituency ID:", constituencyId);
    console.log("======================================");

    // VALIDATE IDS
    if (!getId(electionId) ||
        !getId(voterId) ||
        !getId(constituencyId)) {

        candidateList.innerHTML = "";

        message.textContent =
            "Voter, election or constituency information is missing. Please log in again.";

        return;
    }

    // SAVE SELECTED ELECTION
    sessionStorage.setItem(
        "selectedElectionId",
        String(electionId)
    );

    localStorage.setItem(
        "selectedElectionId",
        String(electionId)
    );

    if (heading) {
        heading.textContent = "Choose Your Candidate";
    }

    try {

        // ==================================
        // CALL BACKEND CANDIDATE API
        // ==================================

        const url =
            API +
            "/api/candidates?electionId=" +
            encodeURIComponent(electionId) +
            "&constituencyId=" +
            encodeURIComponent(constituencyId);

        const response = await fetch(url, {

            method: "GET",

            headers: {
                "Accept": "application/json"
            },

            cache: "no-store"

        });

        const responseText = await response.text();

        let result;

        try {
            result = JSON.parse(responseText);
        } catch {
            throw new Error(
                "Backend returned an invalid response. Check the C++ server."
            );
        }

        if (!response.ok) {

            throw new Error(
                result.message ||
                "Unable to load candidates."
            );
        }

        if (result.success === false) {

            throw new Error(
                result.message ||
                "Candidate request failed."
            );
        }

        // SUPPORT DIFFERENT RESPONSE FORMATS
        const allCandidates = Array.isArray(result)
            ? result
            : result.candidates || result.data || [];

        if (!Array.isArray(allCandidates)) {

            throw new Error(
                "Invalid candidate data received from backend."
            );
        }

        // ==================================
        // CHECK ELECTION AND CONSTITUENCY
        // ==================================

        const candidates = allCandidates.filter(candidate => {

            const candidateElectionId =
                candidate.election_id ??
                candidate.electionId;

            const candidateConstituencyId =
                candidate.constituency_id ??
                candidate.constituencyId;

            return (
                String(candidateElectionId) === String(electionId) &&
                String(candidateConstituencyId) === String(constituencyId)
            );
        });

        // ==================================
        // NO CANDIDATES
        // ==================================

        if (candidates.length === 0) {

            candidateList.innerHTML = "";

            message.style.color = "#dc2626";

            message.textContent =
                "No candidates are registered for Election ID " +
                electionId +
                " and your Constituency ID " +
                constituencyId +
                ". Please select an election with candidates registered for your constituency.";

            console.log(
                "No matching candidates found.",
                {
                    electionId,
                    constituencyId,
                    receivedCandidates: allCandidates.length
                }
            );

            return;
        }

        // ==================================
        // CREATE CANDIDATE TABLE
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
                            data-constituency-name="${escapeHTML(constituencyLabel)}">

                            Select Candidate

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
        // SELECT CANDIDATE BUTTON
        // ==================================

        const buttons =
            candidateList.querySelectorAll(
                ".selectCandidateBtn"
            );

        buttons.forEach(button => {

            button.addEventListener("click", function () {

                const selectedId = this.dataset.id;

                if (!getId(selectedId)) {

                    message.textContent =
                        "Invalid candidate ID.";

                    return;
                }

                const selectedName =
                    this.dataset.name;

                const selectedParty =
                    this.dataset.party;

                const selectedSymbol =
                    this.dataset.symbol;

                const selectedConstituency =
                    this.dataset.constituency;

                const selectedConstituencyName =
                    this.dataset.constituencyName;

                // SAVE ALL SELECTED INFORMATION
                const values = {

                    selectedCandidateId: selectedId,

                    selectedCandidateName: selectedName,

                    selectedPartyName: selectedParty,

                    selectedPartySymbol: selectedSymbol,

                    selectedElectionId: electionId,

                    selectedConstituencyId: selectedConstituency,

                    selectedConstituencyName:
                        selectedConstituencyName,

                    voterId: voterId

                };

                Object.entries(values).forEach(
                    ([key, value]) => {

                        sessionStorage.setItem(
                            key,
                            String(value)
                        );

                        localStorage.setItem(
                            key,
                            String(value)
                        );
                    }
                );

                // PASS DETAILS TO VOTE PAGE
                const query = new URLSearchParams({

                    candidateId: selectedId,

                    electionId: electionId,

                    voterId: voterId,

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

        message.style.color = "green";

        message.textContent =
            buttons.length +
            " candidate(s) loaded successfully.";

    } catch (error) {

        console.error(
            "Candidate loading error:",
            error
        );

        candidateList.innerHTML = "";

        message.style.color = "#dc2626";

        message.textContent = error.message;
    }
}
