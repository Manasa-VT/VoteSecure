
"use strict";

document.addEventListener("DOMContentLoaded", function () {

    const API = "http://127.0.0.1:8080";

    // =====================================
    // HTML ELEMENTS
    // =====================================

    const adminLoginForm =
        document.getElementById("adminLoginForm");

    const emailInput =
        document.getElementById("email");

    const passwordInput =
        document.getElementById("password");

    const message =
        document.getElementById("message");

    const loginButton =
        adminLoginForm
            ? adminLoginForm.querySelector('button[type="submit"]')
            : null;

    // =====================================
    // CHECK HTML ELEMENTS
    // =====================================

    if (
        !adminLoginForm ||
        !emailInput ||
        !passwordInput ||
        !message
    ) {
        console.error(
            "Admin login error: Required HTML elements not found."
        );
        return;
    }

    // =====================================
    // ADMIN LOGIN
    // =====================================

    adminLoginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {

            message.textContent =
                "Please enter email and password.";

            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

            message.textContent =
                "Please enter a valid email address.";

            return;
        }

        if (loginButton) {
            loginButton.disabled = true;
            loginButton.textContent = "Logging in...";
        }

        message.style.color = "#ffffff";

        message.textContent =
            "Verifying administrator credentials...";

        try {

            // =====================================
            // CALL C++ ADMIN LOGIN API
            // =====================================

            const response = await fetch(
                API + "/api/admin/login",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },

                    body: JSON.stringify({
                        email: email,
                        password: password
                    })
                }
            );

            const data = await response.json();

            // =====================================
            // CHECK LOGIN RESPONSE
            // =====================================

            if (!response.ok || data.success !== true) {

                throw new Error(
                    data.message ||
                    data.error ||
                    "Invalid admin credentials."
                );
            }

            // =====================================
            // GET ADMIN DETAILS
            // =====================================

            const adminId = data.adminId;

            const adminName = data.fullName;

            const adminToken = data.adminToken;

            // =====================================
            // VALIDATE ADMIN TOKEN
            // =====================================

            if (
                adminId === undefined ||
                adminId === null ||
                !adminToken ||
                typeof adminToken !== "string"
            ) {

                throw new Error(
                    "Admin ID or authentication token missing."
                );
            }

            // =====================================
            // SAVE ADMIN TOKEN
            // =====================================

            sessionStorage.setItem(
                "adminToken",
                adminToken
            );

            localStorage.setItem(
                "adminToken",
                adminToken
            );

            // =====================================
            // SAVE ADMIN DETAILS
            // =====================================

            sessionStorage.setItem(
                "adminId",
                String(adminId)
            );

            localStorage.setItem(
                "adminId",
                String(adminId)
            );

            sessionStorage.setItem(
                "adminName",
                adminName || "Admin"
            );

            localStorage.setItem(
                "adminName",
                adminName || "Admin"
            );

            sessionStorage.setItem(
                "accountRole",
                "admin"
            );

            localStorage.setItem(
                "accountRole",
                "admin"
            );

            // =====================================
            // VERIFY TOKEN STORAGE
            // =====================================

            const savedToken =
                localStorage.getItem("adminToken");

            if (savedToken !== adminToken) {

                throw new Error(
                    "Unable to save admin authentication token."
                );
            }

            console.log("Admin login successful.");

            console.log(
                "Admin ID:",
                adminId
            );

            console.log(
                "Admin token saved successfully."
            );

            // =====================================
            // LOGIN SUCCESS
            // =====================================

            message.style.color = "#65e6a0";

            message.textContent =
                "Admin login successful! Redirecting...";

            // =====================================
            // REDIRECT TO ADMIN DASHBOARD
            // =====================================

            window.location.href =
                "admin-dashboard.html";

        } catch (error) {

            console.error(
                "Admin Login Error:",
                error
            );

            message.style.color = "#ff7777";

            message.textContent =
                error.message ||
                "Unable to connect to backend.";

        } finally {

            if (loginButton) {
                loginButton.disabled = false;
                loginButton.textContent = "Login Securely";
            }

        }

    });

});
