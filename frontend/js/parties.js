
const API_BASE = "http://127.0.0.1:8080/api/admin/parties";

// ==========================================
// HTML ELEMENTS
// ==========================================

const partyForm = document.getElementById("partyForm");
const partyId = document.getElementById("partyId");
const partyName = document.getElementById("partyName");
const partySymbol = document.getElementById("partySymbol");
const partyDescription = document.getElementById("partyDescription");

const partyImage = document.getElementById("partyImage");
const partyImagePreview = document.getElementById("partyImagePreview");

const partiesTableBody = document.getElementById("partiesTableBody");
const partyMessage = document.getElementById("partyMessage");

const savePartyBtn = document.getElementById("savePartyBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const formTitle = document.getElementById("formTitle");

// ==========================================
// STATE
// ==========================================

let selectedPartyImage = "";
let originalPartyId = "";
let isSaving = false;

// ==========================================
// INITIAL STATE
// ==========================================

partyId.readOnly = true;
cancelEditBtn.style.display = "none";

// ==========================================
// SHOW MESSAGE
// ==========================================

function showMessage(message, isError = false) {
    if (!partyMessage) return;

    partyMessage.textContent = message;
    partyMessage.style.color = isError ? "#ff8b8b" : "#86efac";
}

// ==========================================
// API RESPONSE HANDLER
// ==========================================

async function readApiResponse(response) {
    const responseText = await response.text();

    let result = {};

    try {
        result = responseText ? JSON.parse(responseText) : {};
    } catch {
        throw new Error("Backend returned an invalid response.");
    }

    if (!response.ok || result.success === false) {
        throw new Error(
            result.message ||
            result.error ||
            `Request failed. HTTP ${response.status}`
        );
    }

    return result;
}

// ==========================================
// IMAGE PREVIEW
// ==========================================

function displayPartyImage(image) {
    if (!image) {
        partyImagePreview.removeAttribute("src");
        partyImagePreview.style.display = "none";
        return;
    }

    partyImagePreview.src = image;
    partyImagePreview.style.display = "block";
}

// ==========================================
// IMAGE UPLOAD
// ==========================================

partyImage.addEventListener("change", function () {
    const file = partyImage.files[0];

    if (!file) return;

    if (!["image/png", "image/jpeg"].includes(file.type)) {
        showMessage("Please select a PNG or JPG image.", true);
        partyImage.value = "";
        return;
    }

    if (file.size > 1024 * 1024) {
        showMessage("Image size must be less than 1 MB.", true);
        partyImage.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = function (event) {
        const imageData = event.target.result;

        if (
            typeof imageData !== "string" ||
            !imageData.startsWith("data:image/")
        ) {
            showMessage("Unable to process image.", true);
            return;
        }

        selectedPartyImage = imageData;
        displayPartyImage(imageData);

        showMessage("Party image selected successfully.");
    };

    reader.onerror = function () {
        showMessage("Unable to read image.", true);
    };

    reader.readAsDataURL(file);
});

// ==========================================
// LOAD ALL PARTIES
// GET /api/admin/parties
// ==========================================

async function loadParties() {
    try {
        const response = await fetch(API_BASE, {
            method: "GET",
            headers: {
                "Accept": "application/json"
            },
            cache: "no-store"
        });

        const data = await readApiResponse(response);

        const parties = Array.isArray(data)
            ? data
            : (data.parties || []);

        partiesTableBody.innerHTML = "";

        if (parties.length === 0) {
            partiesTableBody.innerHTML =
                '<tr><td colspan="6">No parties found.</td></tr>';
            return;
        }

        parties.forEach(party => {
            const id = party.party_id ?? party.partyId;
            const name = party.party_name ?? party.partyName ?? "";
            const symbol = party.party_symbol ?? party.partySymbol ?? "";
            const description =
                party.party_description ?? party.partyDescription ?? "";
            const image =
                party.party_image ?? party.partyImage ?? "";

            const row = document.createElement("tr");

            const idCell = document.createElement("td");
            idCell.textContent = id ?? "";
            row.appendChild(idCell);

            const nameCell = document.createElement("td");
            nameCell.textContent = name;
            row.appendChild(nameCell);

            const symbolCell = document.createElement("td");
            symbolCell.textContent = symbol;
            row.appendChild(symbolCell);

            const descriptionCell = document.createElement("td");
            descriptionCell.textContent = description;
            row.appendChild(descriptionCell);

            const imageCell = document.createElement("td");

            if (image && image.startsWith("data:image/")) {
                const img = document.createElement("img");

                img.src = image;
                img.alt = name + " symbol";
                img.style.width = "65px";
                img.style.height = "65px";
                img.style.objectFit = "contain";
                img.style.background = "white";
                img.style.padding = "5px";
                img.style.borderRadius = "6px";

                img.onerror = function () {
                    imageCell.textContent = "Image could not load";
                };

                imageCell.appendChild(img);
            } else {
                imageCell.textContent = "No image";
            }

            row.appendChild(imageCell);

            const actions = document.createElement("td");

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "Edit";
            editButton.className = "action-btn edit-btn";

            editButton.addEventListener("click", function () {
                editParty(party);
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Delete";
            deleteButton.className = "action-btn delete-btn";

            deleteButton.addEventListener("click", function () {
                deleteParty(id);
            });

            actions.append(editButton, deleteButton);
            row.appendChild(actions);

            partiesTableBody.appendChild(row);
        });

    } catch (error) {
        console.error("LOAD PARTIES ERROR:", error);

        partiesTableBody.innerHTML =
            '<tr><td colspan="6">Unable to load parties.</td></tr>';

        showMessage(error.message, true);
    }
}

// ==========================================
// ADD / UPDATE PARTY
// ==========================================

partyForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (isSaving) return;

    const isEditing = originalPartyId !== "";
    const newIdText = partyId.value.trim();

    const party = {
        party_name: partyName.value.trim(),
        party_symbol: partySymbol.value.trim(),
        party_description: partyDescription.value.trim(),
        party_image: selectedPartyImage
    };

    // Validate and send new ID when editing.
    if (isEditing) {
        const newId = Number(newIdText);

        if (
            !newIdText ||
            !Number.isSafeInteger(newId) ||
            newId <= 0
        ) {
            showMessage("Enter a valid positive Party ID.", true);
            partyId.focus();
            return;
        }

        party.party_id = newId;
    }

    if (!party.party_name) {
        showMessage("Please enter a party name.", true);
        partyName.focus();
        return;
    }

    if (party.party_name.length > 100) {
        showMessage("Party name cannot exceed 100 characters.", true);
        partyName.focus();
        return;
    }

    try {
        isSaving = true;

        savePartyBtn.disabled = true;
        cancelEditBtn.disabled = true;

        savePartyBtn.textContent = isEditing
            ? "Updating..."
            : "Adding...";

        const url = isEditing
            ? `${API_BASE}/${encodeURIComponent(originalPartyId)}`
            : API_BASE;

        const response = await fetch(url, {
            method: isEditing ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify(party)
        });

        const result = await readApiResponse(response);

        showMessage(
            result.message ||
            (isEditing
                ? "Party updated successfully!"
                : "Party added successfully!")
        );

        resetForm();
        await loadParties();

    } catch (error) {
        console.error("SAVE PARTY ERROR:", error);
        showMessage(error.message, true);

    } finally {
        isSaving = false;

        savePartyBtn.disabled = false;
        cancelEditBtn.disabled = false;

        savePartyBtn.textContent = originalPartyId
            ? "Update Party"
            : "Add Party";
    }
});

// ==========================================
// EDIT PARTY
// ==========================================

function editParty(party) {
    const currentId = party.party_id ?? party.partyId;

    if (currentId === undefined || currentId === null) {
        showMessage("Cannot edit party: Party ID is missing.", true);
        return;
    }

    originalPartyId = String(currentId);

    // Display ID and allow editing.
    partyId.value = String(currentId);
    partyId.readOnly = false;

    partyName.value =
        party.party_name ?? party.partyName ?? "";

    partySymbol.value =
        party.party_symbol ?? party.partySymbol ?? "";

    partyDescription.value =
        party.party_description ?? party.partyDescription ?? "";

    // Preserve existing image.
    selectedPartyImage =
        party.party_image ?? party.partyImage ?? "";

    displayPartyImage(selectedPartyImage);

    partyImage.value = "";

    formTitle.textContent = "Edit Party";
    savePartyBtn.textContent = "Update Party";
    cancelEditBtn.style.display = "inline-block";

    showMessage("You can now edit the Party ID and party details.");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// ==========================================
// DELETE PARTY
// ==========================================

async function deleteParty(id) {
    if (!id) {
        showMessage("Invalid party ID.", true);
        return;
    }

    if (!confirm("Are you sure you want to delete this party?")) {
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE}/${encodeURIComponent(id)}`,
            {
                method: "DELETE",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        const result = await readApiResponse(response);

        showMessage(result.message || "Party deleted successfully!");

        await loadParties();

    } catch (error) {
        console.error("DELETE PARTY ERROR:", error);
        showMessage(error.message, true);
    }
}

// ==========================================
// RESET FORM
// ==========================================

function resetForm() {
    partyForm.reset();

    partyId.value = "";
    partyId.readOnly = true;

    originalPartyId = "";
    selectedPartyImage = "";

    displayPartyImage("");
    partyImage.value = "";

    formTitle.textContent = "Add New Party";
    savePartyBtn.textContent = "Add Party";

    cancelEditBtn.style.display = "none";
}

// ==========================================
// CANCEL EDIT
// ==========================================

cancelEditBtn.addEventListener("click", function () {
    if (isSaving) return;

    resetForm();
    showMessage("Edit cancelled.");
});

// ==========================================
// INITIAL LOAD
// ==========================================

loadParties();
