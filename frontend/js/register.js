
"use strict";

const API = "http://127.0.0.1:8080";

document.addEventListener("DOMContentLoaded", function () {

    const form = document.getElementById("registerForm");
    const district = document.getElementById("district");
    const constituency = document.getElementById("constituency");
    const message = document.getElementById("message");
    const registerBtn = document.getElementById("registerBtn");

    // LOAD DISTRICTS
    async function loadDistricts() {

        district.disabled = true;
        district.innerHTML = '<option value="">Loading districts...</option>';

        try {
            const response = await fetch(`${API}/api/districts`);
            const data = await response.json();

            if (!response.ok || !data.success || !Array.isArray(data.districts)) {
                throw new Error("Unable to load districts");
            }

            district.innerHTML = '<option value="">Select District</option>';

            data.districts.forEach(item => {
                const option = document.createElement("option");

                option.value = item.district_id ?? item.id;
                option.textContent = item.district_name ?? item.name;

                district.appendChild(option);
            });

            district.disabled = false;

        } catch (error) {
            console.error("District error:", error);
            district.innerHTML = '<option value="">District loading failed</option>';
            message.textContent = error.message;
            message.style.color = "red";
        }
    }

    // LOAD CONSTITUENCIES WHEN DISTRICT IS SELECTED
    district.addEventListener("change", async function () {

        const districtId = district.value;

        constituency.disabled = true;
        constituency.innerHTML = '<option value="">Loading constituencies...</option>';

        if (!districtId) {
            constituency.innerHTML = '<option value="">Select District First</option>';
            return;
        }

        try {
            const response = await fetch(
                `${API}/api/constituencies?districtId=${encodeURIComponent(districtId)}`
            );

            const data = await response.json();

            console.log("Selected district:", districtId);
            console.log("Constituency API response:", data);

            if (!response.ok || !data.success || !Array.isArray(data.constituencies)) {
                throw new Error("Invalid constituency response");
            }

            constituency.innerHTML = '<option value="">Select Constituency</option>';

            data.constituencies.forEach(item => {

                // Support both possible API field names.
                const id = item.constituency_id ?? item.id;
                const name = item.constituency_name ?? item.name;

                if (id == null || name == null) {
                    console.error("Unexpected constituency item:", item);
                    return;
                }

                const option = document.createElement("option");
                option.value = String(id);
                option.textContent = name;

                constituency.appendChild(option);
            });

            if (constituency.options.length > 1) {
                constituency.disabled = false;
                constituency.style.pointerEvents = "auto";
                constituency.selectedIndex = 0;

                message.textContent = "";
                console.log("Constituency dropdown is ENABLED");
            } else {
                constituency.innerHTML =
                    '<option value="">No constituencies available</option>';
                constituency.disabled = true;
            }

        } catch (error) {
            console.error("Constituency error:", error);

            constituency.innerHTML =
                '<option value="">Unable to load constituencies</option>';

            constituency.disabled = true;

            message.textContent = error.message;
            message.style.color = "red";
        }
    });

    // VOTER REGISTRATION
    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        const fullName = document.getElementById("fullName").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const constituencyId = constituency.value;

        if (!fullName || !email || !password) {
            message.textContent = "Please fill in all fields.";
            message.style.color = "red";
            return;
        }

        if (password.length < 8) {
            message.textContent = "Password must contain at least 8 characters.";
            message.style.color = "red";
            return;
        }

        if (!district.value || !constituencyId || constituency.disabled) {
            message.textContent = "Please select your district and constituency.";
            message.style.color = "red";
            return;
        }

        registerBtn.disabled = true;
        registerBtn.textContent = "Registering...";

        try {
            const response = await fetch(`${API}/api/voters/register`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    fullName: fullName,
                    email: email,
                    password: password,
                    constituencyId: Number(constituencyId)
                })
            });

            const data = await response.json();

            if (!response.ok || data.success === false) {
                throw new Error(data.message || data.error || "Registration failed");
            }

            message.textContent =
                data.message || "Registration successful! Await administrator verification.";

            message.style.color = "green";

            form.reset();

            constituency.disabled = true;
            constituency.innerHTML =
                '<option value="">Select District First</option>';

        } catch (error) {
            console.error("Registration error:", error);
            message.textContent = error.message;
            message.style.color = "red";

        } finally {
            registerBtn.disabled = false;
            registerBtn.textContent = "Register";
        }
    });

    loadDistricts();
});
