
cmake_minimum_required(VERSION 3.20)

project(VoteSecure)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(Drogon CONFIG REQUIRED)
find_package(OpenSSL REQUIRED)

add_executable(VoteSecure main.cpp)

target_link_libraries(VoteSecure PRIVATE
        Drogon::Drogon
        OpenSSL::Crypto
)
