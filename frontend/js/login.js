
"use strict";

document.addEventListener("DOMContentLoaded", function () {

    const loginForm = document.getElementById("loginForm");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const loginButton = document.getElementById("loginButton");
    const togglePassword = document.getElementById("togglePassword");
    const message = document.getElementById("message");

    const API = "http://127.0.0.1:8080";

    // CHECK REQUIRED HTML ELEMENTS
    if (
        !loginForm ||
        !emailInput ||
        !passwordInput ||
        !loginButton ||
        !message
    ) {
        alert("Login error: Check the IDs in login.html.");
        return;
    }

    // SHOW / HIDE PASSWORD
    if (togglePassword) {

        togglePassword.addEventListener("click", function () {

            const showing = passwordInput.type === "password";

            passwordInput.type = showing ? "text" : "password";

            togglePassword.setAttribute(
                "aria-label",
                showing ? "Hide password" : "Show password"
            );

            togglePassword.title =
                showing ? "Hide password" : "Show password";

            togglePassword.innerHTML = showing
                ? `<svg viewBox="0 0 24 24">
                    <path d="M3 3l18 18"/>
                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/>
                    <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5
                    c6.4 0 10 7 10 7a16 16 0 0 1-4 4.8"/>
                    <path d="M6.2 6.2C3.5 8 2 12 2 12
                    s3.6 7 10 7c1.4 0 2.7-.3 3.8-.8"/>
                   </svg>`
                : `<svg viewBox="0 0 24 24">
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/>
                    <circle cx="12" cy="12" r="3"/>
                   </svg>`;
        });
    }

    // CLEAR PREVIOUS ACCOUNT SESSION
    function clearPreviousSession() {

        const keys = [
            "voterId",
            "constituencyId",
            "selectedConstituencyId",
            "selectedElectionId",
            "electionId",
            "selectedCandidateId",
            "selectedCandidateName",
            "selectedPartyName",
            "selectedPartySymbol",
            "selectedConstituencyName",
            "fullName",
            "isVerified",
            "adminId",
            "adminName",
            "accountRole"
        ];

        keys.forEach(function (key) {
            sessionStorage.removeItem(key);
            localStorage.removeItem(key);
        });
    }

    // SEND LOGIN REQUEST
    async function sendLoginRequest(endpoint, email, password) {

        const response = await fetch(API + endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify({
                email: email,
                password: password
            })
        });

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                "Invalid response received from server."
            );
        }

        return {
            response: response,
            data: data
        };
    }

    // SAVE VALUE IN BOTH STORAGE LOCATIONS
    function saveSessionValue(key, value) {

        if (value === undefined || value === null) {
            return;
        }

        sessionStorage.setItem(key, String(value));
        localStorage.setItem(key, String(value));
    }

    // CHECK EMAIL VERIFICATION
    function checkEmailVerification(voterData) {

        const verifiedValue =
            voterData.isVerified ??
            voterData.is_verified ??
            voterData.emailVerified ??
            voterData.email_verified;

        const verified =
            verifiedValue === true ||
            verifiedValue === 1 ||
            ["true", "1", "yes"].includes(
                String(verifiedValue).toLowerCase()
            );

        if (!verified) {

            throw new Error(
                "Your email is not verified. Please verify your email before logging in."
            );
        }

        return true;
    }

    // LOGIN FORM SUBMISSION
    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {

            message.textContent =
                "Please enter your email and password.";

            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

            message.textContent =
                "Please enter a valid email address.";

            return;
        }

        loginButton.disabled = true;
        loginButton.textContent = "Logging in...";

        message.style.color = "#ffffff";
        message.textContent = "Checking your account...";

        // CLEAR OLD USER DATA
        clearPreviousSession();

        try {

            // =====================================
            // 1. ADMIN LOGIN
            // =====================================

            message.textContent = "Checking administrator account...";

            const adminResult = await sendLoginRequest(
                "/api/admin/login",
                email,
                password
            );

            const adminResponse = adminResult.response;
            const adminData = adminResult.data;

            if (adminResponse.ok && adminData.success === true) {

                const adminId =
                    adminData.adminId ??
                    adminData.admin_id;

                if (
                    adminId === undefined ||
                    adminId === null ||
                    String(adminId).trim() === ""
                ) {
                    throw new Error(
                        "Admin ID missing from server response."
                    );
                }

                saveSessionValue("adminId", adminId);

                saveSessionValue(
                    "adminName",
                    adminData.fullName ||
                    adminData.full_name ||
                    "Admin"
                );

                saveSessionValue("accountRole", "admin");

                message.style.color = "#65e6a0";

                message.textContent =
                    "Admin login successful! Redirecting...";

                window.location.href = "./admin-dashboard.html";

                return;
            }

            // Continue to voter login only for rejected admin credentials
            if (adminResponse.status !== 401) {

                throw new Error(
                    adminData.message ||
                    "Administrator login request failed."
                );
            }

            // =====================================
            // 2. VOTER LOGIN
            // =====================================

            message.textContent = "Checking voter account...";

            const voterResult = await sendLoginRequest(
                "/api/voters/login",
                email,
                password
            );

            const voterResponse = voterResult.response;
            const voterData = voterResult.data;

            if (
                !voterResponse.ok ||
                voterData.success !== true
            ) {

                throw new Error(
                    voterData.message ||
                    "Invalid email or password."
                );
            }

            // =====================================
            // 3. GET VOTER INFORMATION
            // =====================================

            const voterId =
                voterData.voterId ??
                voterData.voter_id;

            const constituencyId =
                voterData.constituencyId ??
                voterData.constituency_id;

            const fullName =
                voterData.fullName ||
                voterData.full_name ||
                voterData.name ||
                "Voter";

            console.log("Voter login response:", voterData);

            // =====================================
            // 4. VALIDATE VOTER ID
            // =====================================

            if (
                voterId === undefined ||
                voterId === null ||
                !/^[1-9]\d*$/.test(String(voterId).trim())
            ) {

                throw new Error(
                    "Valid Voter ID is missing from server response."
                );
            }

            // =====================================
            // 5. VERIFY EMAIL STATUS
            // =====================================

            checkEmailVerification(voterData);

            // =====================================
            // 6. VALIDATE CONSTITUENCY ID
            // =====================================

            if (
                constituencyId === undefined ||
                constituencyId === null ||
                !/^[1-9]\d*$/.test(String(constituencyId).trim())
            ) {

                throw new Error(
                    "Constituency ID is missing from your voter account."
                );
            }

            // =====================================
            // 7. SAVE VOTER SESSION
            // =====================================

            saveSessionValue("voterId", voterId);

            saveSessionValue(
                "constituencyId",
                constituencyId
            );

            saveSessionValue(
                "selectedConstituencyId",
                constituencyId
            );

            saveSessionValue("fullName", fullName);

            saveSessionValue("isVerified", "true");

            saveSessionValue("accountRole", "voter");

            // =====================================
            // 8. SUCCESSFUL LOGIN
            // =====================================

            message.style.color = "#65e6a0";

            message.textContent =
                "Voter login successful! Redirecting...";

            console.log("Logged-in voter ID:", voterId);
            console.log("Constituency ID:", constituencyId);
            console.log("Voter name:", fullName);

            window.location.href = "./dashboard.html";

            return;

        } catch (error) {

            console.error("Login error:", error);

            message.style.color = "#ff7777";

            message.textContent =
                error.message ||
                "Unable to login. Please try again.";

        } finally {

            loginButton.disabled = false;
            loginButton.textContent = "Login Securely";
        }

    });

});
