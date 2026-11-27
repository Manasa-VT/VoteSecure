
document.addEventListener("DOMContentLoaded", function () {

    const API = "http://127.0.0.1:8080";

    const form = document.getElementById("candidateForm");
    const message = document.getElementById("message");
    const candidateList = document.getElementById("candidateList");

    const candidateName = document.getElementById("candidateName");
    const electionSelect = document.getElementById("electionId");
    const districtSelect = document.getElementById("districtId");
    const constituencySelect = document.getElementById("constituencyId");
    const partySelect = document.getElementById("partyId");

    const addButton = document.getElementById("addCandidateBtn");
    const backButton = document.getElementById("backBtn");
    const applyFiltersBtn = document.getElementById("applyFiltersBtn");
    const clearFiltersBtn = document.getElementById("clearFiltersBtn");

    const searchInput = document.getElementById("searchCandidate");
    const filterElection = document.getElementById("filterElection");
    const filterDistrict = document.getElementById("filterDistrict");
    const filterParty = document.getElementById("filterParty");

    const editCancelContainer =
        document.getElementById("editCancelContainer");

    const cancelEditBtn =
        document.getElementById("cancelEditBtn");

    let candidates = [];
    let editingCandidateId = null;

    let appliedFilters = {
        search: "",
        election: "",
        district: "",
        party: ""
    };

    // API REQUEST

    async function request(path, options = {}) {

        const response = await fetch(API + path, {
            cache: "no-store",
            ...options
        });

        const text = await response.text();

        let data = {};

        try {
            data = text ? JSON.parse(text) : {};
        } catch {
            throw new Error("Invalid response from backend.");
        }

        if (!response.ok || data.success === false) {
            throw new Error(
                data.message || "Request failed. HTTP: " + response.status
            );
        }

        return data;
    }

    // MESSAGE

    function showMessage(text, success = false) {
        message.style.color = success ? "#65ffae" : "#ff8c8c";
        message.textContent = text;
    }

    function getArray(data, property) {

        if (Array.isArray(data)) return data;

        if (Array.isArray(data[property])) return data[property];

        if (Array.isArray(data.data)) return data.data;

        return [];
    }

    // DROPDOWN

    function fillDropdown(select, items, idField, nameField, placeholder) {

        select.innerHTML = "";

        const first = document.createElement("option");
        first.value = "";
        first.textContent = placeholder;
        select.appendChild(first);

        items.forEach(item => {

            const option = document.createElement("option");
            option.value = item[idField];
            option.textContent = item[nameField];

            select.appendChild(option);
        });
    }

    // LOAD ELECTIONS

    async function loadElections() {

        const data = await request("/api/elections");
        const elections = getArray(data, "elections");

        fillDropdown(
            electionSelect,
            elections,
            "election_id",
            "election_name",
            "Select District Election"
        );

        fillDropdown(
            filterElection,
            elections,
            "election_id",
            "election_name",
            "All Elections"
        );
    }

    // LOAD DISTRICTS

    async function loadDistricts() {

        const data = await request("/api/districts");
        const districts = getArray(data, "districts");

        fillDropdown(
            districtSelect,
            districts,
            "district_id",
            "district_name",
            "Select District"
        );

        fillDropdown(
            filterDistrict,
            districts,
            "district_id",
            "district_name",
            "All Districts"
        );
    }

    // LOAD PARTIES

    async function loadParties() {

        const data = await request("/api/parties");
        const parties = getArray(data, "parties");

        fillDropdown(
            partySelect,
            parties,
            "party_id",
            "party_name",
            "Select Political Party"
        );

        fillDropdown(
            filterParty,
            parties,
            "party_id",
            "party_name",
            "All Political Parties"
        );
    }

    // LOAD CONSTITUENCIES

    async function loadConstituencies(
        districtId,
        selectedConstituencyId = null
    ) {

        constituencySelect.disabled = true;

        constituencySelect.innerHTML =
            '<option value="">Loading constituencies...</option>';

        if (!districtId) {

            constituencySelect.innerHTML =
                '<option value="">Select District First</option>';

            return;
        }

        const data = await request(
            "/api/constituencies?districtId=" +
            encodeURIComponent(districtId)
        );

        const constituencies = getArray(data, "constituencies");

        fillDropdown(
            constituencySelect,
            constituencies,
            "constituency_id",
            "constituency_name",
            "Select Constituency"
        );

        constituencySelect.disabled = constituencies.length === 0;

        if (selectedConstituencyId !== null) {
            constituencySelect.value = String(selectedConstituencyId);
        }
    }

    districtSelect.addEventListener("change", async function () {

        try {
            await loadConstituencies(districtSelect.value);
        } catch (error) {

            constituencySelect.disabled = true;

            constituencySelect.innerHTML =
                '<option value="">Unable to load constituencies</option>';

            showMessage(error.message);
        }
    });

    // DISPLAY CANDIDATES

    function displayCandidates() {

        const filtered = candidates.filter(candidate => {

            const name = String(candidate.full_name || "").toLowerCase();

            return (
                name.includes(appliedFilters.search) &&
                (!appliedFilters.election ||
                    String(candidate.election_id) === appliedFilters.election) &&
                (!appliedFilters.district ||
                    String(candidate.district_id) === appliedFilters.district) &&
                (!appliedFilters.party ||
                    String(candidate.party_id) === appliedFilters.party)
            );
        });

        candidateList.innerHTML = "";

        if (filtered.length === 0) {

            const empty = document.createElement("p");
            empty.className = "empty-message";
            empty.textContent = "No matching candidates found.";

            candidateList.appendChild(empty);
            return;
        }

        filtered.forEach(candidate => {

            const card = document.createElement("div");
            card.className = "candidate-card";

            const name = document.createElement("h4");
            name.textContent = candidate.full_name || "Unnamed Candidate";

            const details = document.createElement("p");

            details.textContent =
                "Candidate ID: " + candidate.candidate_id +
                "\nElection: " + (candidate.election_name || "N/A") +
                " (ID: " + candidate.election_id + ")" +
                "\nDistrict: " + (candidate.district_name || "N/A") +
                "\nConstituency: " + (candidate.constituency_name || "N/A") +
                "\nPolitical Party: " + (candidate.party_name || "N/A") +
                "\nParty Symbol: " + (candidate.party_symbol || "N/A");

            const actions = document.createElement("div");
            actions.className = "candidate-actions";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "edit-btn";
            editButton.textContent = "Edit";

            editButton.addEventListener("click", () => {
                editCandidate(candidate);
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "delete-btn";
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", () => {
                deleteCandidate(candidate);
            });

            actions.appendChild(editButton);
            actions.appendChild(deleteButton);

            card.appendChild(name);
            card.appendChild(details);
            card.appendChild(actions);

            candidateList.appendChild(card);
        });
    }

    // APPLY FILTERS

    applyFiltersBtn.addEventListener("click", function () {

        appliedFilters = {
            search: searchInput.value.trim().toLowerCase(),
            election: filterElection.value,
            district: filterDistrict.value,
            party: filterParty.value
        };

        displayCandidates();

        showMessage("Candidate filters applied successfully.", true);
    });

    // CLEAR FILTERS

    clearFiltersBtn.addEventListener("click", function () {

        searchInput.value = "";
        filterElection.value = "";
        filterDistrict.value = "";
        filterParty.value = "";

        appliedFilters = {
            search: "",
            election: "",
            district: "",
            party: ""
        };

        displayCandidates();

        showMessage("All filters cleared.", true);
    });

    // LOAD ALL ADMIN CANDIDATES
    // IMPORTANT: GET /api/admin/candidates

    async function loadCandidates() {

        candidateList.textContent = "Loading candidates...";

        try {

            const data = await request("/api/admin/candidates");

            candidates = getArray(data, "candidates").map(candidate => ({
                ...candidate,
                full_name: candidate.candidate_name || candidate.full_name || ""
            }));

            displayCandidates();

        } catch (error) {

            candidateList.textContent =
                "Unable to load candidates: " + error.message;
        }
    }

    // ADD / UPDATE CANDIDATE

    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        const fullName = candidateName.value.trim();
        const electionId = Number(electionSelect.value);
        const districtId = Number(districtSelect.value);
        const constituencyId = Number(constituencySelect.value);
        const partyId = Number(partySelect.value);

        if (
            !fullName ||
            !electionId ||
            !districtId ||
            !constituencyId ||
            !partyId
        ) {
            showMessage("Please enter and select all candidate details.");
            return;
        }

        const candidateData = {
            fullName,
            electionId,
            constituencyId,
            partyId
        };

        const isEditing = editingCandidateId !== null;

        addButton.disabled = true;
        addButton.textContent = isEditing
            ? "Updating Candidate..."
            : "Adding Candidate...";

        try {

            const path = isEditing
                ? "/api/admin/candidates/" + editingCandidateId
                : "/api/admin/candidates";

            const data = await request(path, {
                method: isEditing ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(candidateData)
            });

            showMessage(
                data.message || "Candidate saved successfully!",
                true
            );

            resetForm();
            await loadCandidates();

        } catch (error) {

            showMessage(error.message);

        } finally {

            addButton.disabled = false;

            addButton.textContent =
                editingCandidateId !== null
                    ? "Update Candidate"
                    : "Add Candidate";
        }
    });

    // EDIT CANDIDATE

    async function editCandidate(candidate) {

        if (!candidate.party_id || !candidate.district_id) {
            showMessage(
                "Candidate party or district information is missing."
            );
            return;
        }

        try {

            editingCandidateId = candidate.candidate_id;

            candidateName.value = candidate.full_name;
            electionSelect.value = String(candidate.election_id);
            districtSelect.value = String(candidate.district_id);
            partySelect.value = String(candidate.party_id);

            await loadConstituencies(
                candidate.district_id,
                candidate.constituency_id
            );

            if (!constituencySelect.value) {
                throw new Error("Could not select candidate constituency.");
            }

            addButton.textContent = "Update Candidate";
            editCancelContainer.style.display = "block";

            showMessage(
                "Editing candidate ID: " + candidate.candidate_id,
                true
            );

            form.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        } catch (error) {

            resetForm();
            showMessage(error.message);
        }
    }

    // DELETE CANDIDATE

    async function deleteCandidate(candidate) {

        const confirmed = confirm(
            "Are you sure you want to delete " +
            candidate.full_name +
            " (Candidate ID: " + candidate.candidate_id + ")?"
        );

        if (!confirmed) return;

        try {

            const data = await request(
                "/api/admin/candidates/" + candidate.candidate_id,
                { method: "DELETE" }
            );

            showMessage(
                data.message || "Candidate deleted successfully!",
                true
            );

            await loadCandidates();

        } catch (error) {

            showMessage(error.message);
        }
    }

    // RESET FORM

    function resetForm() {

        form.reset();

        editingCandidateId = null;

        constituencySelect.disabled = true;

        constituencySelect.innerHTML =
            '<option value="">Select District First</option>';

        addButton.textContent = "Add Candidate";
        editCancelContainer.style.display = "none";
    }

    // CANCEL EDIT

    cancelEditBtn.addEventListener("click", function () {

        resetForm();
        showMessage("Edit cancelled.", true);
    });

    // BACK TO DASHBOARD

    backButton.addEventListener("click", function () {
        window.location.href = "admin-dashboard.html";
    });

    // INITIALIZE

    async function initializePage() {

        try {

            await Promise.all([
                loadElections(),
                loadDistricts(),
                loadParties()
            ]);

            await loadCandidates();

        } catch (error) {

            showMessage(
                "Page initialization failed: " + error.message
            );
        }
    }

    initializePage();

});
