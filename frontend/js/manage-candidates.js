
"use strict";

document.addEventListener("DOMContentLoaded", function () {

    const API = "http://127.0.0.1:8080";

    // =====================================================
    // ADMIN TOKEN
    // =====================================================

    function getAdminToken() {
        return sessionStorage.getItem("adminToken") ||
               localStorage.getItem("adminToken") ||
               "";
    }

    // =====================================================
    // HTML ELEMENTS
    // =====================================================

    const candidateForm = document.getElementById("candidateForm");
    const candidateName = document.getElementById("candidateName");
    const voterIdInput = document.getElementById("voterId");
    const electionIdInput = document.getElementById("electionId");
    const districtIdInput = document.getElementById("districtId");
    const constituencyIdInput = document.getElementById("constituencyId");
    const partyIdInput = document.getElementById("partyId");
    const message = document.getElementById("message");

    const votedVoterFilter =
        document.getElementById("votedVoterFilter");

    const filterVotedVoterBtn =
        document.getElementById("filterVotedVoterBtn");

    const refreshVotedVotersBtn =
        document.getElementById("refreshVotedVotersBtn");

    const votedVoterDetails =
        document.getElementById("votedVoterDetails");

    const backBtn = document.getElementById("backBtn");

    // =====================================================
    // DATA
    // =====================================================

    let registeredVoters = [];
    let votedVoters = [];
    let elections = [];
    let districts = [];
    let parties = [];
    let constituencies = [];
    let selectedVoterId = null;

    // =====================================================
    // COMMON HELPERS
    // =====================================================

    function showMessage(text, success = false) {
        if (!message) return;

        message.textContent = text;
        message.style.color = success ? "green" : "red";
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            }[char];
        });
    }

    function getValue(object, ...keys) {
        for (const key of keys) {
            if (
                object &&
                object[key] !== undefined &&
                object[key] !== null
            ) {
                return object[key];
            }
        }

        return "";
    }

    function getArray(data) {
        if (Array.isArray(data)) return data;

        if (!data || typeof data !== "object") return [];

        const possibleKeys = [
            "data",
            "voters",
            "elections",
            "districts",
            "parties",
            "constituencies",
            "results",
            "items"
        ];

        for (const key of possibleKeys) {
            if (Array.isArray(data[key])) {
                return data[key];
            }
        }

        return [];
    }

    // =====================================================
    // API REQUEST
    // =====================================================

    async function apiRequest(endpoint, method = "GET", body = null) {

        const token = getAdminToken();

        if (!token) {
            throw new Error(
                "Admin token missing. Please login again."
            );
        }

        const headers = {
            "Authorization": "Bearer " + token
        };

        if (body !== null) {
            headers["Content-Type"] = "application/json";
        }

        const options = {
            method,
            headers
        };

        if (body !== null) {
            options.body = JSON.stringify(body);
        }

        const response = await fetch(API + endpoint, options);

        const responseText = await response.text();

        let data = {};

        try {
            data = responseText
                ? JSON.parse(responseText)
                : {};
        } catch {
            data = { message: responseText };
        }

        if (!response.ok) {
            throw new Error(
                data.message ||
                data.error ||
                "Request failed. HTTP " + response.status
            );
        }

        return data;
    }

    // =====================================================
    // NORMALIZE VOTER DATA
    // =====================================================

    function normalizeVoter(v) {

        return {
            voterId: Number(
                getValue(v, "voterId", "voter_id", "id")
            ),

            fullName: getValue(
                v,
                "fullName",
                "full_name",
                "name"
            ),

            email: getValue(v, "email"),

            dateOfBirth: getValue(
                v,
                "dateOfBirth",
                "date_of_birth",
                "dob"
            ),

            constituencyId: Number(
                getValue(v, "constituencyId", "constituency_id")
            ),

            isVerified: getValue(
                v,
                "isVerified",
                "is_verified"
            ),

            createdAt: getValue(
                v,
                "createdAt",
                "created_at"
            )
        };
    }

    // =====================================================
    // NORMALIZE VOTE DATA
    // =====================================================

    function normalizeVote(v) {

        return {
            voteId: getValue(v, "voteId", "vote_id"),

            voterId: Number(
                getValue(v, "voterId", "voter_id")
            ),

            electionId: Number(
                getValue(v, "electionId", "election_id")
            ),

            candidateId: Number(
                getValue(v, "candidateId", "candidate_id")
            ),

            candidateName: getValue(
                v,
                "candidateName",
                "candidate_name"
            ),

            electionName: getValue(
                v,
                "electionName",
                "election_name"
            ),

            votedAt: getValue(
                v,
                "votedAt",
                "voted_at"
            ),

            status: getValue(v, "status") || "Recorded"
        };
    }

    // =====================================================
    // LOAD ELECTIONS
    // =====================================================

    async function loadElections() {

        const data = await apiRequest("/api/elections");

        elections = getArray(data);

        if (!electionIdInput) return;

        electionIdInput.innerHTML =
            '<option value="">Select Election</option>';

        elections.forEach(election => {

            const id = Number(
                getValue(
                    election,
                    "electionId",
                    "election_id"
                )
            );

            const name = getValue(
                election,
                "electionName",
                "election_name"
            );

            if (id > 0) {
                electionIdInput.add(
                    new Option(
                        name || "Election " + id,
                        id
                    )
                );
            }
        });
    }

    // =====================================================
    // LOAD DISTRICTS
    // =====================================================

    async function loadDistricts() {

        const data = await apiRequest("/api/districts");

        districts = getArray(data);

        if (!districtIdInput) return;

        districtIdInput.innerHTML =
            '<option value="">Select District</option>';

        districts.forEach(district => {

            const id = Number(
                getValue(
                    district,
                    "districtId",
                    "district_id"
                )
            );

            const name = getValue(
                district,
                "districtName",
                "district_name"
            );

            if (id > 0) {
                districtIdInput.add(
                    new Option(
                        name || "District " + id,
                        id
                    )
                );
            }
        });
    }

    // =====================================================
    // LOAD PARTIES
    // =====================================================

    async function loadParties() {

        const data = await apiRequest("/api/parties");

        parties = getArray(data);

        if (!partyIdInput) return;

        partyIdInput.innerHTML =
            '<option value="">Select Party</option>';

        parties.forEach(party => {

            const id = Number(
                getValue(
                    party,
                    "partyId",
                    "party_id"
                )
            );

            const name = getValue(
                party,
                "partyName",
                "party_name",
                "name"
            );

            if (id > 0) {
                partyIdInput.add(
                    new Option(
                        name || "Party " + id,
                        id
                    )
                );
            }
        });
    }

    // =====================================================
    // LOAD CONSTITUENCIES
    // =====================================================

    async function loadConstituencies(
        districtId,
        selectedId = null
    ) {

        if (!constituencyIdInput) return;

        constituencyIdInput.innerHTML =
            '<option value="">Loading constituencies...</option>';

        constituencyIdInput.disabled = true;

        try {

            const data = await apiRequest(
                "/api/constituencies?districtId=" +
                encodeURIComponent(districtId)
            );

            constituencies = getArray(data);

            constituencyIdInput.innerHTML =
                '<option value="">Select Constituency</option>';

            constituencies.forEach(item => {

                const id = Number(
                    getValue(
                        item,
                        "constituencyId",
                        "constituency_id"
                    )
                );

                const name = getValue(
                    item,
                    "constituencyName",
                    "constituency_name"
                );

                if (id <= 0) return;

                const option = new Option(
                    (name || "Constituency") +
                    " (ID: " + id + ")",
                    id
                );

                if (selectedId && id === Number(selectedId)) {
                    option.selected = true;
                }

                constituencyIdInput.add(option);
            });

            constituencyIdInput.disabled = false;

        } catch (error) {

            constituencyIdInput.innerHTML =
                '<option value="">Unable to load constituencies</option>';

            console.error(
                "Constituency loading error:",
                error
            );

            showMessage(error.message);
        }
    }

    // =====================================================
    // DISTRICT CHANGE
    // =====================================================

    if (districtIdInput) {

        districtIdInput.addEventListener("change", function () {

            const districtId = Number(this.value);

            if (districtId > 0) {

                loadConstituencies(districtId);

            } else {

                constituencies = [];

                constituencyIdInput.innerHTML =
                    '<option value="">Select District First</option>';

                constituencyIdInput.disabled = true;
            }
        });
    }

    // =====================================================
    // LOAD REGISTERED VOTERS
    // =====================================================

    async function loadVoters() {

        const data = await apiRequest("/api/admin/voters");

        registeredVoters = getArray(data)
            .map(normalizeVoter)
            .filter(voter => voter.voterId > 0);

        populateCandidateVoterDropdown();
    }

    // =====================================================
    // CANDIDATE FORM VOTER ID DROPDOWN
    // NUMERIC VOTER IDs ONLY
    // =====================================================

    function populateCandidateVoterDropdown() {

        if (!voterIdInput) return;

        const previousValue = voterIdInput.value;

        voterIdInput.innerHTML =
            '<option value="">Select Voter ID</option>';

        registeredVoters.forEach(voter => {

            if (!voter.voterId) return;

            voterIdInput.add(
                new Option(
                    String(voter.voterId),
                    voter.voterId
                )
            );
        });

        if (
            previousValue &&
            registeredVoters.some(
                voter => voter.voterId === Number(previousValue)
            )
        ) {
            voterIdInput.value = previousValue;
        }
    }

    // =====================================================
    // AUTO-FILL CANDIDATE NAME
    // =====================================================

    if (voterIdInput) {

        voterIdInput.addEventListener("change", function () {

            const voterId = Number(this.value);

            const voter = registeredVoters.find(
                item => item.voterId === voterId
            );

            if (candidateName) {
                candidateName.value =
                    voter ? voter.fullName || "" : "";
            }
        });
    }

    // =====================================================
    // LOAD VOTERS WHO HAVE VOTED
    // =====================================================

    async function loadVotedVoters() {

        if (!votedVoterFilter) return;

        votedVoterFilter.innerHTML =
            '<option value="">Loading voter IDs...</option>';

        const data = await apiRequest(
            "/api/admin/voters/voted"
        );

        votedVoters = getArray(data);

        populateVotedVoterDropdown();
    }

    // =====================================================
    // POPULATE VOTED VOTER DROPDOWN
    // NUMERIC IDs ONLY
    // =====================================================

    function populateVotedVoterDropdown() {

        if (!votedVoterFilter) return;

        votedVoterFilter.innerHTML =
            '<option value="">Select Voter ID</option>';

        const voterIds = new Set();

        votedVoters.forEach(item => {

            const id = Number(
                getValue(item, "voterId", "voter_id")
            );

            if (id > 0) {
                voterIds.add(id);
            }
        });

        [...voterIds]
            .sort((a, b) => a - b)
            .forEach(id => {

                votedVoterFilter.add(
                    new Option(String(id), id)
                );
            });

        if (voterIds.size === 0) {

            votedVoterFilter.innerHTML =
                '<option value="">No voters have voted yet</option>';
        }
    }

    // =====================================================
    // FIND VOTER PROFILE
    // =====================================================

    function getVoterForId(voterId) {

        const id = Number(voterId);

        const registered = registeredVoters.find(
            voter => voter.voterId === id
        );

        if (registered) return registered;

        const voted = votedVoters.find(
            item =>
                Number(
                    getValue(item, "voterId", "voter_id")
                ) === id
        );

        return voted ? normalizeVoter(voted) : null;
    }

    // =====================================================
    // GET VOTING HISTORY
    // =====================================================

    function getVotesForVoter(voterId) {

        return votedVoters
            .filter(item =>
                Number(
                    getValue(item, "voterId", "voter_id")
                ) === Number(voterId)
            )
            .map(normalizeVote);
    }

    // =====================================================
    // GET CONSTITUENCY NAME
    // =====================================================

    function getConstituencyName(constituencyId) {

        const constituency = constituencies.find(item =>
            Number(
                getValue(
                    item,
                    "constituencyId",
                    "constituency_id"
                )
            ) === Number(constituencyId)
        );

        return constituency
            ? getValue(
                constituency,
                "constituencyName",
                "constituency_name"
            )
            : constituencyId || "Not available";
    }

    // =====================================================
    // DISPLAY VOTER PROFILE AND VOTING HISTORY
    // =====================================================

    function displayVotedVoterDetails(voterId) {

        if (!votedVoterDetails) return;

        selectedVoterId = Number(voterId);

        const voter = getVoterForId(selectedVoterId);

        const votes = getVotesForVoter(selectedVoterId);

        if (!voter) {

            votedVoterDetails.innerHTML =
                '<p class="empty-message">Voter details were not found.</p>';

            return;
        }

        const constituencyName =
            getConstituencyName(voter.constituencyId);

        let historyHTML = "";

        if (votes.length === 0) {

            historyHTML =
                '<p class="empty-message">No voting history found.</p>';

        } else {

            historyHTML = `
                <div style="width:100%;overflow-x:auto;">
                    <table style="
                        width:100%;
                        border-collapse:collapse;
                        margin-top:15px;
                        background:white;
                    ">
                        <thead>
                            <tr style="background:#dbeafe;">
                                <th style="padding:10px;border:1px solid #94a3b8;">Vote ID</th>
                                <th style="padding:10px;border:1px solid #94a3b8;">Election</th>
                                <th style="padding:10px;border:1px solid #94a3b8;">Candidate</th>
                                <th style="padding:10px;border:1px solid #94a3b8;">Voting Date</th>
                                <th style="padding:10px;border:1px solid #94a3b8;">Status</th>
                            </tr>
                        </thead>

                        <tbody>
                            ${votes.map(vote => `
                                <tr>
                                    <td style="padding:10px;border:1px solid #94a3b8;">
                                        ${escapeHTML(vote.voteId)}
                                    </td>

                                    <td style="padding:10px;border:1px solid #94a3b8;">
                                        ${escapeHTML(
                                            vote.electionName ||
                                            vote.electionId ||
                                            "Not available"
                                        )}
                                    </td>

                                    <td style="padding:10px;border:1px solid #94a3b8;">
                                        ${escapeHTML(
                                            vote.candidateName ||
                                            vote.candidateId ||
                                            "Not available"
                                        )}
                                    </td>

                                    <td style="padding:10px;border:1px solid #94a3b8;">
                                        ${escapeHTML(
                                            vote.votedAt || "Not available"
                                        )}
                                    </td>

                                    <td style="padding:10px;border:1px solid #94a3b8;">
                                        ${escapeHTML(vote.status)}
                                    </td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>
            `;
        }

        // =====================================================
        // COMPACT VOTER PROFILE - SPACING CORRECTED
        // =====================================================

        votedVoterDetails.innerHTML = `

            <div class="candidate-card"
                 style="padding:14px 16px; margin-bottom:12px;">

                <h4 style="
                    margin:0 0 10px 0;
                    padding:0;
                    line-height:1.3;
                ">
                    Voter Profile
                </h4>

                <div style="
                    display:grid;
                    grid-template-columns:130px minmax(0, 1fr);
                    column-gap:12px;
                    row-gap:5px;
                    line-height:1.4;
                    margin:0;
                    padding:0;
                ">

                    <strong style="margin:0;">Voter ID:</strong>
                    <span style="margin:0; overflow-wrap:anywhere;">
                        ${escapeHTML(voter.voterId)}
                    </span>

                    <strong style="margin:0;">Full Name:</strong>
                    <span style="margin:0; overflow-wrap:anywhere;">
                        ${escapeHTML(voter.fullName || "Not available")}
                    </span>

                    <strong style="margin:0;">Email:</strong>
                    <span style="margin:0; overflow-wrap:anywhere;">
                        ${escapeHTML(voter.email || "Not available")}
                    </span>

                    <strong style="margin:0;">Date of Birth:</strong>
                    <span style="margin:0;">
                        ${escapeHTML(voter.dateOfBirth || "Not available")}
                    </span>

                    <strong style="margin:0;">Constituency:</strong>
                    <span style="margin:0;">
                        ${escapeHTML(constituencyName)}
                    </span>

                </div>

            </div>

            <div class="candidate-card">

                <h4>Voting History</h4>

                ${historyHTML}

            </div>

            <div class="voter-voting-buttons">

                <button
                    type="button"
                    id="editVoterAccountBtn"
                >
                    Edit Voter Account
                </button>

                <button
                    type="button"
                    id="deleteVoterAccountBtn"
                    class="delete-btn"
                >
                    Deactivate Voter Account
                </button>

            </div>
        `;

        document
            .getElementById("editVoterAccountBtn")
            .addEventListener("click", editVoterAccount);

        document
            .getElementById("deleteVoterAccountBtn")
            .addEventListener("click", deleteVoterAccount);
    }

    // =====================================================
    // VIEW VOTER DETAILS BUTTON
    // =====================================================

    if (filterVotedVoterBtn) {

        filterVotedVoterBtn.addEventListener(
            "click",
            function () {

                const voterId = Number(votedVoterFilter.value);

                if (!voterId) {
                    alert("Please select a voter ID.");
                    return;
                }

                displayVotedVoterDetails(voterId);
            }
        );
    }

    // =====================================================
    // VOTED VOTER DROPDOWN CHANGE
    // =====================================================

    if (votedVoterFilter) {

        votedVoterFilter.addEventListener("change", function () {

            if (votedVoterDetails) {

                votedVoterDetails.innerHTML =
                    '<p class="empty-message">Click View Details to display this voter.</p>';
            }

            selectedVoterId = null;
        });
    }

    // =====================================================
    // REFRESH VOTED VOTERS BUTTON
    // =====================================================

    if (refreshVotedVotersBtn) {

        refreshVotedVotersBtn.addEventListener(
            "click",
            async function () {

                try {

                    refreshVotedVotersBtn.disabled = true;

                    await loadVoters();

                    await loadVotedVoters();

                    if (votedVoterDetails) {

                        votedVoterDetails.innerHTML =
                            '<p class="empty-message">Select a voter ID to view voting details.</p>';
                    }

                    selectedVoterId = null;

                    alert("Voter IDs refreshed successfully.");

                } catch (error) {

                    alert(
                        "Unable to refresh voter IDs: " +
                        error.message
                    );

                } finally {

                    refreshVotedVotersBtn.disabled = false;
                }
            }
        );
    }

    // =====================================================
    // EDIT VOTER ACCOUNT - INLINE FORM
    // PUT /api/admin/voters/{voterId}
    // =====================================================

    function formatDateForInput(value) {

        if (!value) return "";

        const text = String(value).trim();

        const match = text.match(/^(\d{4}-\d{2}-\d{2})/);

        return match ? match[1] : "";
    }

    function editVoterAccount() {

        const voterId = selectedVoterId;

        const voter = getVoterForId(voterId);

        if (!voter || !votedVoterDetails) {

            showMessage("Voter account not found.");

            return;
        }

        const constituencyValue = voter.constituencyId || "";

        votedVoterDetails.innerHTML = `

            <div class="candidate-card">

                <h4>Edit Voter Account</h4>

                <form id="editVoterInlineForm">

                    <div class="form-group">

                        <label for="editVoterFullName">
                            Full Name
                        </label>

                        <input
                            type="text"
                            id="editVoterFullName"
                            maxlength="100"
                            value="${escapeHTML(voter.fullName || "")}"
                            required
                        >

                    </div>

                    <div class="form-group">

                        <label for="editVoterEmail">
                            Email
                        </label>

                        <input
                            type="email"
                            id="editVoterEmail"
                            maxlength="254"
                            value="${escapeHTML(voter.email || "")}"
                            required
                        >

                    </div>

                    <div class="form-group">

                        <label for="editVoterDob">
                            Date of Birth
                        </label>

                        <input
                            type="date"
                            id="editVoterDob"
                            value="${escapeHTML(formatDateForInput(voter.dateOfBirth))}"
                        >

                    </div>

                    <div class="form-group">

                        <label for="editVoterConstituency">
                            Constituency ID
                        </label>

                        <input
                            type="number"
                            id="editVoterConstituency"
                            min="1"
                            step="1"
                            value="${escapeHTML(constituencyValue)}"
                            required
                        >

                        <span class="field-note">
                            Enter the existing constituency ID.
                        </span>

                    </div>

                    <div class="voter-voting-buttons">

                        <button
                            type="submit"
                            id="saveVoterChangesBtn"
                        >
                            Save Changes
                        </button>

                        <button
                            type="button"
                            id="cancelVoterEditBtn"
                            class="delete-btn"
                        >
                            Cancel
                        </button>

                    </div>

                </form>

            </div>
        `;

        const editForm =
            document.getElementById("editVoterInlineForm");

        const cancelButton =
            document.getElementById("cancelVoterEditBtn");

        cancelButton.addEventListener("click", function () {

            displayVotedVoterDetails(voterId);

        });

        editForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const fullName = document
                .getElementById("editVoterFullName")
                .value.trim();

            const email = document
                .getElementById("editVoterEmail")
                .value.trim();

            const dateOfBirth = document
                .getElementById("editVoterDob")
                .value;

            const constituencyId = Number(
                document.getElementById("editVoterConstituency").value
            );

            if (
                !fullName ||
                !email ||
                !Number.isInteger(constituencyId) ||
                constituencyId <= 0
            ) {

                showMessage(
                    "Please enter a valid name, email and constituency ID."
                );

                return;
            }

            const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (!emailPattern.test(email)) {

                showMessage("Please enter a valid email address.");

                return;
            }

            const payload = {
                fullName: fullName,
                email: email,
                constituencyId: constituencyId
            };

            const saveButton =
                document.getElementById("saveVoterChangesBtn");

            try {

                saveButton.disabled = true;

                saveButton.textContent = "Saving Changes...";

                const result = await apiRequest(
                    "/api/admin/voters/" + voterId,
                    "PUT",
                    payload
                );

                showMessage(
                    result.message ||
                    "Voter account updated successfully.",
                    true
                );

                await loadVoters();

                await loadVotedVoters();

                if (votedVoterFilter) {
                    votedVoterFilter.value = String(voterId);
                }

                displayVotedVoterDetails(voterId);

            } catch (error) {

                showMessage(
                    "Unable to update voter account: " +
                    error.message
                );

                saveButton.disabled = false;

                saveButton.textContent = "Save Changes";
            }
        });
    }

    // =====================================================
    // DEACTIVATE VOTER ACCOUNT
    // DELETE /api/admin/voters/{voterId}
    // =====================================================

    async function deleteVoterAccount() {

        const voterId = selectedVoterId;

        if (!voterId) {

            alert("Please select a voter.");

            return;
        }

        const confirmed = confirm(

            "Are you sure you want to deactivate voter account " +
            voterId + "?\n\n" +

            "The voter will no longer be able to log in. " +

            "Previous voting records will be preserved."

        );

        if (!confirmed) return;

        try {

            const result = await apiRequest(
                "/api/admin/voters/" + voterId,
                "DELETE"
            );

            alert(
                result.message ||
                "Voter account deactivated successfully."
            );

            selectedVoterId = null;

            if (votedVoterDetails) {

                votedVoterDetails.innerHTML = `

                    <p class="empty-message">
                        Select a voter ID to view voting details.
                    </p>

                `;
            }

            await loadVoters();

            await loadVotedVoters();

        } catch (error) {

            alert(
                "Unable to deactivate voter account: " +
                error.message
            );
        }
    }

    // =====================================================
    // ADD CANDIDATE
    // POST /api/admin/candidates
    // =====================================================

    if (candidateForm) {

        candidateForm.addEventListener(
            "submit",
            async function (event) {

                event.preventDefault();

                const fullName = candidateName.value.trim();

                const voterId = Number(voterIdInput.value);

                const electionId = Number(electionIdInput.value);

                const constituencyId =
                    Number(constituencyIdInput.value);

                const partyId = Number(partyIdInput.value);

                if (
                    !fullName ||
                    !voterId ||
                    !electionId ||
                    !constituencyId ||
                    !partyId
                ) {

                    showMessage(
                        "Please fill in all candidate details."
                    );

                    return;
                }

                const selectedVoter = registeredVoters.find(
                    voter => voter.voterId === voterId
                );

                if (!selectedVoter) {

                    showMessage(
                        "Please select a valid registered Voter ID."
                    );

                    return;
                }

                const payload = {
                    fullName,
                    voterId,
                    electionId,
                    constituencyId,
                    partyId
                };

                const submitButton =
                    document.getElementById("addCandidateBtn");

                try {

                    if (submitButton) {

                        submitButton.disabled = true;

                        submitButton.textContent =
                            "Adding Candidate...";
                    }

                    const result = await apiRequest(
                        "/api/admin/candidates",
                        "POST",
                        payload
                    );

                    showMessage(
                        result.message ||
                        "Candidate added successfully.",
                        true
                    );

                    candidateForm.reset();

                    if (constituencyIdInput) {

                        constituencyIdInput.innerHTML =
                            '<option value="">Select District First</option>';

                        constituencyIdInput.disabled = true;
                    }

                    populateCandidateVoterDropdown();

                } catch (error) {

                    showMessage(
                        "Unable to add candidate: " +
                        error.message
                    );

                } finally {

                    if (submitButton) {

                        submitButton.disabled = false;

                        submitButton.textContent = "Add Candidate";
                    }
                }
            }
        );
    }

    // =====================================================
    // BACK TO ADMIN DASHBOARD
    // =====================================================

    if (backBtn) {

        backBtn.addEventListener("click", function () {

            window.location.href = "admin-dashboard.html";

        });
    }

    // =====================================================
    // INITIALIZE PAGE
    // =====================================================

    async function initializePage() {

        if (!getAdminToken()) {

            alert("Admin token missing. Please login again.");

            window.location.href = "login.html";

            return;
        }

        try {

            await Promise.all([

                loadElections(),

                loadDistricts(),

                loadParties()

            ]);

            await loadVoters();

            await loadVotedVoters();

            showMessage(
                "Candidate management loaded successfully.",
                true
            );

        } catch (error) {

            console.error(
                "Page initialization error:",
                error
            );

            showMessage(
                "Unable to load page: " + error.message
            );
        }
    }

    initializePage();

});
