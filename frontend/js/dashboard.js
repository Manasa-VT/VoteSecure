
const voterId = sessionStorage.getItem("voterId");
const fullName = sessionStorage.getItem("fullName");

if (!voterId) {
    window.location.href = "login.html";
}

document.getElementById("welcome").textContent =
    "Welcome, " + (fullName || "Voter") + "!";

document.getElementById("logoutBtn").addEventListener("click", function () {
    sessionStorage.clear();
    window.location.href = "login.html";
});

document.getElementById("viewElectionsBtn").addEventListener("click", function () {
    window.location.href = "elections.html";
});
