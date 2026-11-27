
document.addEventListener("DOMContentLoaded", function () {

    // Check admin login
    const adminId = sessionStorage.getItem("adminId");
    const adminName = sessionStorage.getItem("adminName");

    if (!adminId) {
        window.location.replace("admin.html");
        return;
    }

    document.getElementById("welcome").textContent =
        "Welcome, " + (adminName || "Admin") + "!";

    // Load dashboard statistics
    async function loadDashboardStats() {

        const message = document.getElementById("statsMessage");

        try {
            const response = await fetch(
                "http://127.0.0.1:8080/api/admin/dashboard-stats",
                { cache: "no-store" }
            );

            const data = await response.json();

            if (!response.ok || data.success !== true) {
                throw new Error(data.message || "Unable to load statistics.");
            }

            document.getElementById("totalVoters").textContent =
                data.totalVoters;

            document.getElementById("totalElections").textContent =
                data.totalElections;

            document.getElementById("totalCandidates").textContent =
                data.totalCandidates;

            document.getElementById("totalVotes").textContent =
                data.totalVotes;

            message.textContent = "Dashboard statistics loaded successfully.";
            message.style.color = "green";

        } catch (error) {
            console.error("Dashboard error:", error);

            message.textContent =
                "Unable to load dashboard statistics. Check backend connection.";

            message.style.color = "red";
        }
    }

    loadDashboardStats();

    // Logout
    document.getElementById("adminLogoutBtn")
        .addEventListener("click", function () {

            if (!confirm("Are you sure you want to logout?")) {
                return;
            }

            sessionStorage.removeItem("adminId");
            sessionStorage.removeItem("adminName");

            window.location.replace("admin.html");
        });

});
