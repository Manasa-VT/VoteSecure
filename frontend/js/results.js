
document.addEventListener("DOMContentLoaded", function () {

    const API = "http://127.0.0.1:8080";

    const loadResultsBtn = document.getElementById("loadResultsBtn");
    const resultsList = document.getElementById("resultsList");
    const electionSelect = document.getElementById("electionId");

    // LOAD ELECTIONS
    async function loadElections() {
        electionSelect.innerHTML =
            '<option value="">Loading elections...</option>';

        try {
            const response = await fetch(`${API}/api/elections`);
            const data = await response.json();

            if (!response.ok) {
                throw new Error("Unable to load elections.");
            }

            const elections = Array.isArray(data)
                ? data
                : data.elections || [];

            const uniqueElections = [
                ...new Map(
                    elections.map(e => [e.election_id, e])
                ).values()
            ];

            electionSelect.innerHTML =
                '<option value="">Select an Election</option>';

            uniqueElections.forEach(election => {
                const option = document.createElement("option");
                option.value = election.election_id;
                option.textContent =
                    `Election ${election.election_id} - ${election.election_name}`;
                electionSelect.appendChild(option);
            });

            if (uniqueElections.length === 0) {
                electionSelect.innerHTML =
                    '<option value="">No elections available</option>';
            }

        } catch (error) {
            electionSelect.innerHTML =
                '<option value="">Failed to load elections</option>';
            resultsList.textContent = error.message;
        }
    }

    // LOAD RESULTS
    loadResultsBtn.addEventListener("click", async function () {

        const electionId = electionSelect.value;

        if (!electionId) {
            resultsList.textContent = "Please select an election.";
            return;
        }

        resultsList.textContent = "Loading results...";
        loadResultsBtn.disabled = true;

        try {
            const response = await fetch(
                `${API}/api/results?electionId=${encodeURIComponent(electionId)}`
            );

            const data = await response.json();

            console.log("Results API response:", data);

            if (!response.ok || !data.success ||
                !Array.isArray(data.electionResults)) {
                resultsList.textContent =
                    data.message || "Unable to load results.";
                return;
            }

            const results = data.electionResults;
            resultsList.innerHTML = "";

            // TOTAL ELECTION VOTES
            const totalVotes = Number(data.totalElectionVotes) ||
                results.reduce((sum, item) =>
                    sum + (Number(item.totalVotes) || 0), 0);

            const summary = document.createElement("div");
            summary.style.padding = "20px";
            summary.style.margin = "15px 0";
            summary.style.background = "rgba(255,255,255,0.15)";
            summary.style.borderRadius = "12px";

            const summaryTitle = document.createElement("h2");
            summaryTitle.textContent = "Election Results";

            const total = document.createElement("h3");
            total.textContent = `Total Votes Cast: ${totalVotes}`;

            summary.append(summaryTitle, total);
            resultsList.appendChild(summary);

            if (results.length === 0) {
                const message = document.createElement("p");
                message.textContent =
                    "No candidates or results available for this election.";
                resultsList.appendChild(message);
                return;
            }

            const highestVotes = Math.max(
                ...results.map(item =>
                    Number(item.totalVotes) || 0
                )
            );

            const leadingCandidates = results.filter(item =>
                highestVotes > 0 &&
                Number(item.totalVotes) === highestVotes
            );

            const isTie = leadingCandidates.length > 1;

            // TIE STATUS
            const tieStatus = document.createElement("h3");
            tieStatus.style.margin = "15px 0";
            tieStatus.textContent = isTie
                ? "⚖️ Current Results: Tie"
                : highestVotes > 0
                    ? "🏆 One Candidate Currently Leading"
                    : "No votes recorded yet";

            resultsList.appendChild(tieStatus);

            // CANDIDATE CARDS
            results.forEach(item => {

                const card = document.createElement("div");

                card.style.padding = "18px";
                card.style.margin = "15px 0";
                card.style.background = "rgba(255,255,255,0.12)";
                card.style.border = "1px solid rgba(255,255,255,0.2)";
                card.style.borderRadius = "12px";

                const name = document.createElement("h3");
                name.textContent =
                    item.candidateName || "Unknown Candidate";

                const party = document.createElement("p");
                party.textContent =
                    "Party: " + (item.partyName || "Independent");

                const votesCount = Number(item.totalVotes) || 0;

                const votes = document.createElement("p");
                votes.textContent = `Total Votes: ${votesCount}`;

                const percentageValue =
                    item.votePercentage !== undefined
                        ? Number(item.votePercentage)
                        : totalVotes > 0
                            ? (votesCount / totalVotes) * 100
                            : 0;

                const percentage = document.createElement("p");
                percentage.textContent =
                    `Vote Percentage: ${percentageValue.toFixed(2)}%`;

                card.append(name, party, votes, percentage);

                // LEADER / TIE
                if (highestVotes > 0 && votesCount === highestVotes) {
                    const leader = document.createElement("h3");
                    leader.textContent = isTie
                        ? "⚖️ Joint Leading Candidate"
                        : "🏆 Leading Candidate";
                    card.appendChild(leader);
                }

                // PROGRESS BAR
                const progress = document.createElement("div");
                progress.style.width = "100%";
                progress.style.height = "12px";
                progress.style.background = "rgba(255,255,255,0.2)";
                progress.style.borderRadius = "10px";
                progress.style.marginTop = "10px";
                progress.style.overflow = "hidden";

                const bar = document.createElement("div");
                bar.style.width =
                    `${Math.max(0, Math.min(100, percentageValue))}%`;
                bar.style.height = "100%";
                bar.style.background = "#28c76f";
                bar.style.borderRadius = "10px";

                progress.appendChild(bar);
                card.appendChild(progress);

                resultsList.appendChild(card);
            });

            const note = document.createElement("p");
            note.style.marginTop = "20px";
            note.textContent =
                "Note: These are current results. The official winner is declared only after the election ends and results are finalized.";

            resultsList.appendChild(note);

        } catch (error) {
            console.error("Results error:", error);
            resultsList.textContent =
                "Cannot connect to backend. Check whether your backend is running.";
        } finally {
            loadResultsBtn.disabled = false;
        }
    });

    loadElections();

});
