
const adminLoginForm = document.getElementById("adminLoginForm");
const message = document.getElementById("message");

adminLoginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
        const response = await fetch("http://127.0.0.1:8080/api/admin/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (response.ok) {
            sessionStorage.setItem("adminId", data.adminId);
            sessionStorage.setItem("adminName", data.fullName);
            message.textContent = "Admin login successful!";

            window.location.href = "admin-dashboard.html";
        } else {
            message.textContent = data.message || data.error || "Login failed.";
        }
    } catch (error) {
        message.textContent = "Cannot connect to backend.";
    }
});
