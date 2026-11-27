FROM ubuntu:24.04 AS build
RUN apt-get update && apt-get install -y build-essential cmake libdrogon-dev libssl-dev libcurl4-openssl-dev
WORKDIR /app
COPY . .
RUN cmake -S . -B build && cmake --build build -j2
FROM ubuntu:24.04
RUN apt-get update && apt-get install -y libdrogon1t64 libssl3t64 libcurl4 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/build/VoteSecure .
CMD ["./VoteSecure"]
