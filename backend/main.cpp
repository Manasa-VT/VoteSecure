
#include <iostream>
#include <memory>
#include <functional>
#include <string>
#include <array>
#include <stdexcept>
#include <cstdlib>

#include <drogon/drogon.h>

#include <openssl/evp.h>
#include <openssl/rand.h>
#include <openssl/crypto.h>

using namespace drogon;

// ==========================================
// PASSWORD UTILITIES
// ==========================================

std::string toHex(const unsigned char* data, size_t length)
{
    const char* digits = "0123456789abcdef";
    std::string result;

    for (size_t i = 0; i < length; ++i)
    {
        result += digits[data[i] >> 4];
        result += digits[data[i] & 0x0F];
    }

    return result;
}

bool fromHex(const std::string& hex,
             unsigned char* output,
             size_t length)
{
    if (hex.size() != length * 2)
        return false;

    auto hexValue = [](char c) -> int
    {
        if (c >= '0' && c <= '9') return c - '0';
        if (c >= 'a' && c <= 'f') return c - 'a' + 10;
        if (c >= 'A' && c <= 'F') return c - 'A' + 10;
        return -1;
    };

    for (size_t i = 0; i < length; ++i)
    {
        int high = hexValue(hex[i * 2]);
        int low = hexValue(hex[i * 2 + 1]);

        if (high < 0 || low < 0)
            return false;

        output[i] =
            static_cast<unsigned char>((high << 4) | low);
    }

    return true;
}

// ==========================================
// HASH PASSWORD
// ==========================================

bool hashPassword(const std::string& password,
                  std::string& output)
{
    constexpr int iterations = 210000;

    std::array<unsigned char, 16> salt{};
    std::array<unsigned char, 32> hash{};

    if (RAND_bytes(
            salt.data(),
            static_cast<int>(salt.size())) != 1)
        return false;

    if (PKCS5_PBKDF2_HMAC(
            password.c_str(),
            static_cast<int>(password.size()),
            salt.data(),
            static_cast<int>(salt.size()),
            iterations,
            EVP_sha256(),
            static_cast<int>(hash.size()),
            hash.data()) != 1)
        return false;

    output =
        "pbkdf2_sha256$" +
        std::to_string(iterations) + "$" +
        toHex(salt.data(), salt.size()) + "$" +
        toHex(hash.data(), hash.size());

    return true;
}

// ==========================================
// VERIFY PASSWORD
// ==========================================

bool verifyPassword(const std::string& password,
                    const std::string& storedHash)
{
    const std::string prefix = "pbkdf2_sha256$";

    if (storedHash.rfind(prefix, 0) != 0)
        return false;

    size_t first = storedHash.find('$', prefix.size());

    if (first == std::string::npos)
        return false;

    size_t second = storedHash.find('$', first + 1);

    if (second == std::string::npos)
        return false;

    int iterations = 0;

    try
    {
        iterations = std::stoi(
            storedHash.substr(
                prefix.size(),
                first - prefix.size()));
    }
    catch (...)
    {
        return false;
    }

    if (iterations < 10000 || iterations > 1000000)
        return false;

    std::array<unsigned char, 16> salt{};
    std::array<unsigned char, 32> expected{};
    std::array<unsigned char, 32> actual{};

    if (!fromHex(
            storedHash.substr(
                first + 1,
                second - first - 1),
            salt.data(),
            salt.size()))
        return false;

    if (!fromHex(
            storedHash.substr(second + 1),
            expected.data(),
            expected.size()))
        return false;

    if (PKCS5_PBKDF2_HMAC(
            password.c_str(),
            static_cast<int>(password.size()),
            salt.data(),
            static_cast<int>(salt.size()),
            iterations,
            EVP_sha256(),
            static_cast<int>(actual.size()),
            actual.data()) != 1)
        return false;

    return CRYPTO_memcmp(
        actual.data(),
        expected.data(),
        actual.size()) == 0;
}

// ==========================================
// JSON ERROR RESPONSE
// ==========================================

HttpResponsePtr createErrorResponse(
    const std::string& message,
    HttpStatusCode status)
{
    Json::Value response;
    response["success"] = false;
    response["message"] = message;

    auto httpResponse =
        HttpResponse::newHttpJsonResponse(response);

    httpResponse->setStatusCode(status);

    return httpResponse;
}


// ==========================================
// MAIN APPLICATION
// ==========================================

int main()
{
    const char* portEnv = std::getenv("PORT");
    int port = portEnv ? std::stoi(portEnv) : 8080;
    auto& application = drogon::app();

    // Load configuration before registering routes.
    application.loadConfigFile("config.json");

    // ======================================
    // 1. HOME API
    // GET /
    // ======================================

    application.registerHandler(
        "/",
        [](const HttpRequestPtr&,
           std::function<void(const HttpResponsePtr&)>&& callback)
        {
            Json::Value response;
            response["success"] = true;
            response["message"] =
                "Welcome to VoteSecure Online Voting System!";

            callback(
                HttpResponse::newHttpJsonResponse(response));
        },
        {Get}
    );

    // ======================================
    // 2. DATABASE TEST API
    // GET /api/db/test
    // ======================================

    application.registerHandler(
        "/api/db/test",
        [](const HttpRequestPtr&,
           std::function<void(const HttpResponsePtr&)>&& callback)
        {
            auto db = drogon::app().getDbClient();

            if (!db)
            {
                callback(createErrorResponse(
                    "Database client is not configured.",
                    k500InternalServerError));
                return;
            }

            auto cb = std::make_shared<
                std::function<void(const HttpResponsePtr&)>
            >(std::move(callback));

            db->execSqlAsync(
                "SELECT 1",

                [cb](const drogon::orm::Result&)
                {
                    Json::Value response;
                    response["success"] = true;
                    response["message"] =
                        "MySQL database connected successfully!";

                    (*cb)(
                        HttpResponse::newHttpJsonResponse(response));
                },

                [cb](const drogon::orm::DrogonDbException&)
                {
                    (*cb)(createErrorResponse(
                        "MySQL database connection failed.",
                        k500InternalServerError));
                }
            );
        },
        {Get}
    );

    // ======================================
    // 3. VOTER REGISTRATION
    // POST /api/voters/register
    // ======================================

    application.registerHandler(
        "/api/voters/register",
        [](const HttpRequestPtr& req,
           std::function<void(const HttpResponsePtr&)>&& callback)
        {
            auto data = req->getJsonObject();

            if (!data ||
                !data->isMember("fullName") ||
                !data->isMember("email") ||
                !data->isMember("password"))
            {
                callback(createErrorResponse(
                    "Full name, email and password are required.",
                    k400BadRequest));
                return;
            }

            std::string fullName =
                (*data)["fullName"].asString();

            std::string email =
                (*data)["email"].asString();

            std::string password =
                (*data)["password"].asString();

            if (fullName.empty() ||
                email.empty() ||
                password.length() < 8)
            {
                callback(createErrorResponse(
                    "Enter valid details. Password must contain at least 8 characters.",
                    k400BadRequest));
                return;
            }

            std::string passwordHash;

            if (!hashPassword(password, passwordHash))
            {
                callback(createErrorResponse(
                    "Password security processing failed.",
                    k500InternalServerError));
                return;
            }

            auto db = drogon::app().getDbClient();

            if (!db)
            {
                callback(createErrorResponse(
                    "Database client is not configured.",
                    k500InternalServerError));
                return;
            }

            auto cb = std::make_shared<
                std::function<void(const HttpResponsePtr&)>
            >(std::move(callback));

            db->execSqlAsync(
                "INSERT INTO voters "
                "(full_name, email, password_hash, is_verified) "
                "VALUES (?, ?, ?, 0)",

                [cb](const drogon::orm::Result&)
                {
                    Json::Value response;
                    response["success"] = true;
                    response["message"] =
                        "Voter registered successfully!";

                    auto httpResponse =
                        HttpResponse::newHttpJsonResponse(response);

                    httpResponse->setStatusCode(k201Created);
                    (*cb)(httpResponse);
                },

                [cb](const drogon::orm::DrogonDbException&)
                {
                    (*cb)(createErrorResponse(
                        "Registration failed. Email may already be registered.",
                        k400BadRequest));
                },

                fullName,
                email,
                passwordHash
            );
        },
        {Post}
    );

    // ======================================
    // 4. VOTER LOGIN
    // POST /api/voters/login
    // ======================================

    application.registerHandler(
        "/api/voters/login",
        [](const HttpRequestPtr& req,
           std::function<void(const HttpResponsePtr&)>&& callback)
        {
            auto data = req->getJsonObject();

            if (!data ||
                !data->isMember("email") ||
                !data->isMember("password"))
            {
                callback(createErrorResponse(
                    "Email and password are required.",
                    k400BadRequest));
                return;
            }

            std::string email =
                (*data)["email"].asString();

            std::string password =
                (*data)["password"].asString();

            if (email.empty() || password.empty())
            {
                callback(createErrorResponse(
                    "Email and password cannot be empty.",
                    k400BadRequest));
                return;
            }

            auto db = drogon::app().getDbClient();

            if (!db)
            {
                callback(createErrorResponse(
                    "Database unavailable.",
                    k500InternalServerError));
                return;
            }

            auto cb = std::make_shared<
                std::function<void(const HttpResponsePtr&)>
            >(std::move(callback));

            db->execSqlAsync(
                "SELECT voter_id, full_name, password_hash, is_verified "
                "FROM voters WHERE email = ? LIMIT 1",

                [cb, password](const drogon::orm::Result& result)
                {
                    if (result.empty())
                    {
                        (*cb)(createErrorResponse(
                            "Invalid email or password.",
                            k401Unauthorized));
                        return;
                    }

                    const auto& voter = result[0];

                    std::string storedHash =
                        voter["password_hash"].as<std::string>();

                    if (!verifyPassword(password, storedHash))
                    {
                        (*cb)(createErrorResponse(
                            "Invalid email or password.",
                            k401Unauthorized));
                        return;
                    }

                    Json::Value response;
                    response["success"] = true;
                    response["message"] = "Login successful!";
                    response["voterId"] =
                        voter["voter_id"].as<int>();
                    response["fullName"] =
                        voter["full_name"].as<std::string>();
                    response["isVerified"] =
                        voter["is_verified"].as<int>() != 0;

                    (*cb)(
                        HttpResponse::newHttpJsonResponse(response));
                },

                [cb](const drogon::orm::DrogonDbException&)
                {
                    (*cb)(createErrorResponse(
                        "Login could not be completed.",
                        k500InternalServerError));
                },

                email
            );
        },
        {Post}
    );

    // ======================================
    // 5. INITIAL ADMIN SETUP
    // POST /api/admin/setup
    // ======================================

    application.registerHandler(
        "/api/admin/setup",
        [](const HttpRequestPtr& req,
           std::function<void(const HttpResponsePtr&)>&& callback)
        {
            auto data = req->getJsonObject();

            if (!data ||
                !data->isMember("fullName") ||
                !data->isMember("email") ||
                !data->isMember("password"))
            {
                callback(createErrorResponse(
                    "Full name, email and password are required.",
                    k400BadRequest));
                return;
            }

            std::string name =
                (*data)["fullName"].asString();

            std::string email =
                (*data)["email"].asString();

            std::string password =
                (*data)["password"].asString();

            if (name.empty() || email.empty() ||
                password.length() < 8)
            {
                callback(createErrorResponse(
                    "Enter valid admin details. Password must contain at least 8 characters.",
                    k400BadRequest));
                return;
            }

            std::string passwordHash;

            if (!hashPassword(password, passwordHash))
            {
                callback(createErrorResponse(
                    "Password security processing failed.",
                    k500InternalServerError));
                return;
            }

            auto db = drogon::app().getDbClient();

            if (!db)
            {
                callback(createErrorResponse(
                    "Database unavailable.",
                    k500InternalServerError));
                return;
            }

            auto cb = std::make_shared<
                std::function<void(const HttpResponsePtr&)>
            >(std::move(callback));

            db->execSqlAsync(
                "SELECT COUNT(*) AS total FROM admins",

                [db, cb, name, email, passwordHash]
                (const drogon::orm::Result& result)
                {
                    if (result[0]["total"].as<int>() > 0)
                    {
                        (*cb)(createErrorResponse(
                            "Admin setup is already completed.",
                            k403Forbidden));
                        return;
                    }

                    db->execSqlAsync(
                        "INSERT INTO admins "
                        "(full_name, email, password_hash) "
                        "VALUES (?, ?, ?)",

                        [cb](const drogon::orm::Result&)
                        {
                            Json::Value response;
                            response["success"] = true;
                            response["message"] =
                                "Initial admin account created successfully.";

                            auto httpResponse =
                                HttpResponse::newHttpJsonResponse(response);

                            httpResponse->setStatusCode(k201Created);
                            (*cb)(httpResponse);
                        },

                        [cb](const drogon::orm::DrogonDbException&)
                        {
                            (*cb)(createErrorResponse(
                                "Admin account creation failed.",
                                k400BadRequest));
                        },

                        name,
                        email,
                        passwordHash
                    );
                },

                [cb](const drogon::orm::DrogonDbException&)
                {
                    (*cb)(createErrorResponse(
                        "Could not check admin setup.",
                        k500InternalServerError));
                }
            );
        },
        {Post}
    );

    // ======================================
    // 6. ADMIN LOGIN
    // POST /api/admin/login
    // ======================================

    application.registerHandler(
        "/api/admin/login",
        [](const HttpRequestPtr& req,
           std::function<void(const HttpResponsePtr&)>&& callback)
        {
            auto data = req->getJsonObject();

            if (!data ||
                !data->isMember("email") ||
                !data->isMember("password"))
            {
                callback(createErrorResponse(
                    "Email and password are required.",
                    k400BadRequest));
                return;
            }

            std::string email =
                (*data)["email"].asString();

            std::string password =
                (*data)["password"].asString();

            if (email.empty() || password.empty())
            {
                callback(createErrorResponse(
                    "Email and password cannot be empty.",
                    k400BadRequest));
                return;
            }

            auto db = drogon::app().getDbClient();

            if (!db)
            {
                callback(createErrorResponse(
                    "Database unavailable.",
                    k500InternalServerError));
                return;
            }

            auto cb = std::make_shared<
                std::function<void(const HttpResponsePtr&)>
            >(std::move(callback));

            db->execSqlAsync(
                "SELECT admin_id, full_name, password_hash "
                "FROM admins WHERE email = ? LIMIT 1",

                [cb, password](const drogon::orm::Result& result)
                {
                    if (result.empty())
                    {
                        (*cb)(createErrorResponse(
                            "Invalid admin credentials.",
                            k401Unauthorized));
                        return;
                    }

                    const auto& admin = result[0];

                    std::string storedHash =
                        admin["password_hash"].as<std::string>();

                    if (!verifyPassword(password, storedHash))
                    {
                        (*cb)(createErrorResponse(
                            "Invalid admin credentials.",
                            k401Unauthorized));
                        return;
                    }

                    Json::Value response;
                    response["success"] = true;
                    response["message"] = "Admin login successful!";
                    response["adminId"] =
                        admin["admin_id"].as<int>();
                    response["fullName"] =
                        admin["full_name"].as<std::string>();

                    (*cb)(
                        HttpResponse::newHttpJsonResponse(response));
                },

                [cb](const drogon::orm::DrogonDbException&)
                {
                    (*cb)(createErrorResponse(
                        "Admin login failed.",
                        k500InternalServerError));
                },

                email
            );
        },
        {Post}
    );

    // ==========================================
    // 7. GET ALL ELECTIONS
    // GET /api/elections
    // ==========================================

    application.registerHandler(
        "/api/elections",
        [](const HttpRequestPtr&,
           std::function<void(const HttpResponsePtr&)>&& callback)
        {
            auto db = drogon::app().getDbClient();

            if (!db)
            {
                callback(createErrorResponse(
                    "Database unavailable.",
                    k500InternalServerError));
                return;
            }

            auto cb = std::make_shared<
                std::function<void(const HttpResponsePtr&)>
            >(std::move(callback));

            db->execSqlAsync(
                "SELECT election_id, election_name, "
                "start_time, end_time, status "
                "FROM elections ORDER BY election_id DESC",

                [cb](const drogon::orm::Result& result)
                {
                    Json::Value elections(Json::arrayValue);

                    for (const auto& row : result)
                    {
                        Json::Value election;

                        election["election_id"] =
                            row["election_id"].as<int>();

                        election["election_name"] =
                            row["election_name"].as<std::string>();

                        election["status"] =
                            row["status"].as<std::string>();

                        elections.append(election);
                    }

                    (*cb)(
                        HttpResponse::newHttpJsonResponse(elections));
                },

                [cb](const drogon::orm::DrogonDbException&)
                {
                    (*cb)(createErrorResponse(
                        "Could not retrieve elections.",
                        k500InternalServerError));
                }
            );
        },
        {Get}
    );

// ==========================================
// CREATE ELECTION
// POST /api/admin/elections
// ==========================================

application.registerHandler(
    "/api/admin/elections",
    [](const HttpRequestPtr& req,
       std::function<void(const HttpResponsePtr&)>&& callback)
    {
        auto data = req->getJsonObject();

        if (!data ||
            !data->isMember("electionName") ||
            !data->isMember("startDate") ||
            !data->isMember("endDate"))
        {
            callback(createErrorResponse(
                "Election name, start date and end date are required.",
                k400BadRequest));
            return;
        }

        std::string name = (*data)["electionName"].asString();
        std::string start = (*data)["startDate"].asString();
        std::string end = (*data)["endDate"].asString();

        if (name.empty() || start.empty() || end.empty() || end <= start)
        {
            callback(createErrorResponse(
                "Enter valid election details and dates.",
                k400BadRequest));
            return;
        }

        auto db = drogon::app().getDbClient();

        if (!db)
        {
            callback(createErrorResponse(
                "Database unavailable.",
                k500InternalServerError));
            return;
        }

        auto cb = std::make_shared<
            std::function<void(const HttpResponsePtr&)>
        >(std::move(callback));

        db->execSqlAsync(
            "INSERT INTO elections "
            "(election_name, start_time, end_time, status) "
            "VALUES (?, ?, ?, 'UPCOMING')",

            [cb](const drogon::orm::Result&)
            {
                Json::Value response;
                response["success"] = true;
                response["message"] =
                    "Election created successfully!";

                auto httpResponse =
                    HttpResponse::newHttpJsonResponse(response);

                httpResponse->setStatusCode(k201Created);
                (*cb)(httpResponse);
            },

            [cb](const drogon::orm::DrogonDbException&)
            {
                (*cb)(createErrorResponse(
                    "Election creation failed.",
                    k500InternalServerError));
            },

            name,
            start,
            end
        );
    },
    {Post}
);

// ==========================================
// ADD CANDIDATE
// POST /api/admin/candidates
// ==========================================

application.registerHandler(
    "/api/admin/candidates",
    [](const HttpRequestPtr& req,
       std::function<void(const HttpResponsePtr&)>&& callback)
    {
        auto data = req->getJsonObject();

        if (!data ||
            !data->isMember("fullName") ||
            !data->isMember("electionId") ||
            !data->isMember("constituencyId") ||
            !data->isMember("partyId"))
        {
            callback(createErrorResponse(
                "All candidate details are required.",
                k400BadRequest));
            return;
        }

        std::string fullName =
            (*data)["fullName"].asString();

        int electionId =
            (*data)["electionId"].asInt();

        int constituencyId =
            (*data)["constituencyId"].asInt();

        int partyId =
            (*data)["partyId"].asInt();

        if (fullName.empty() ||
            electionId <= 0 ||
            constituencyId <= 0 ||
            partyId <= 0)
        {
            callback(createErrorResponse(
                "Enter valid candidate details.",
                k400BadRequest));
            return;
        }

        auto db = drogon::app().getDbClient();

        if (!db)
        {
            callback(createErrorResponse(
                "Database unavailable.",
                k500InternalServerError));
            return;
        }

        auto cb = std::make_shared<
            std::function<void(const HttpResponsePtr&)>
        >(std::move(callback));

        db->execSqlAsync(
            "INSERT INTO candidates "
            "(full_name, party_id, constituency_id, election_id) "
            "VALUES (?, ?, ?, ?)",

            [cb](const drogon::orm::Result&)
            {
                Json::Value response;
                response["success"] = true;
                response["message"] =
                    "Candidate added successfully!";

                auto httpResponse =
                    HttpResponse::newHttpJsonResponse(response);

                httpResponse->setStatusCode(k201Created);
                (*cb)(httpResponse);
            },

            [cb](const drogon::orm::DrogonDbException&)
            {
                (*cb)(createErrorResponse(
                    "Candidate addition failed. Check election, party and constituency IDs.",
                    k500InternalServerError));
            },

            fullName,
            partyId,
            constituencyId,
            electionId
        );
    },
    {Post}
);

// ==========================================
// GET ALL CANDIDATES
// GET /api/candidates
// ==========================================

application.registerHandler(
    "/api/candidates",
    [](const HttpRequestPtr& req,
       std::function<void(const HttpResponsePtr&)>&& callback)
    {
        auto db = drogon::app().getDbClient();

        if (!db)
        {
            callback(createErrorResponse(
                "Database unavailable.",
                k500InternalServerError));
            return;
        }

        auto cb = std::make_shared<
            std::function<void(const HttpResponsePtr&)>
        >(std::move(callback));

        auto electionId = req->getParameter("electionId");

        if (!electionId.empty())
        {
            int id = 0;

            try
            {
                id = std::stoi(electionId);
            }
            catch (...)
            {
                (*cb)(createErrorResponse(
                    "Invalid election ID.",
                    k400BadRequest));
                return;
            }

            db->execSqlAsync(
                "SELECT c.candidate_id, c.full_name, "
                "c.election_id, c.constituency_id, "
                "COALESCE(p.party_name, 'Independent') AS party_name "
                "FROM candidates c "
                "LEFT JOIN parties p ON p.party_id = c.party_id "
                "WHERE c.election_id = ? "
                "ORDER BY c.full_name",

                [cb](const drogon::orm::Result& result)
                {
                    Json::Value candidates(Json::arrayValue);

                    for (const auto& row : result)
                    {
                        Json::Value candidate;
                        candidate["candidate_id"] =
                            row["candidate_id"].as<int>();
                        candidate["full_name"] =
                            row["full_name"].as<std::string>();
                        candidate["election_id"] =
                            row["election_id"].as<int>();
                        candidate["constituency_id"] =
                            row["constituency_id"].as<int>();
                        candidate["party_name"] =
                            row["party_name"].as<std::string>();

                        candidates.append(candidate);
                    }

                    (*cb)(
                        HttpResponse::newHttpJsonResponse(candidates));
                },

                [cb](const drogon::orm::DrogonDbException&)
                {
                    (*cb)(createErrorResponse(
                        "Could not retrieve candidates.",
                        k500InternalServerError));
                },

                id
            );
        }
        else
        {
            db->execSqlAsync(
                "SELECT c.candidate_id, c.full_name, "
                "c.election_id, c.constituency_id, "
                "COALESCE(p.party_name, 'Independent') AS party_name "
                "FROM candidates c "
                "LEFT JOIN parties p ON p.party_id = c.party_id "
                "ORDER BY c.candidate_id DESC",

                [cb](const drogon::orm::Result& result)
                {
                    Json::Value candidates(Json::arrayValue);

                    for (const auto& row : result)
                    {
                        Json::Value candidate;
                        candidate["candidate_id"] =
                            row["candidate_id"].as<int>();
                        candidate["full_name"] =
                            row["full_name"].as<std::string>();
                        candidate["election_id"] =
                            row["election_id"].as<int>();
                        candidate["constituency_id"] =
                            row["constituency_id"].as<int>();
                        candidate["party_name"] =
                            row["party_name"].as<std::string>();

                        candidates.append(candidate);
                    }

                    (*cb)(
                        HttpResponse::newHttpJsonResponse(candidates));
                },

                [cb](const drogon::orm::DrogonDbException&)
                {
                    (*cb)(createErrorResponse(
                        "Could not retrieve candidates.",
                        k500InternalServerError));
                }
            );
        }
    },
    {Get}
);

    // ======================================
    // 7. CAST VOTE
    // POST /api/votes/cast
    // ======================================

    application.registerHandler(
        "/api/votes/cast",
        [](const HttpRequestPtr& req,
           std::function<void(const HttpResponsePtr&)>&& callback)
        {
            auto data = req->getJsonObject();

            if (!data ||
                !data->isMember("voterId") ||
                !data->isMember("electionId") ||
                !data->isMember("candidateId"))
            {
                callback(createErrorResponse(
                    "Voter, election and candidate IDs are required.",
                    k400BadRequest));
                return;
            }

            int voterId = (*data)["voterId"].asInt();
            int electionId = (*data)["electionId"].asInt();
            int candidateId = (*data)["candidateId"].asInt();

            if (voterId <= 0 ||
                electionId <= 0 ||
                candidateId <= 0)
            {
                callback(createErrorResponse(
                    "Invalid IDs.",
                    k400BadRequest));
                return;
            }

            auto db = drogon::app().getDbClient();

            if (!db)
            {
                callback(createErrorResponse(
                    "Database unavailable.",
                    k500InternalServerError));
                return;
            }

            auto cb = std::make_shared<
                std::function<void(const HttpResponsePtr&)>
            >(std::move(callback));

            db->execSqlAsync(
            "INSERT INTO votes "
"(election_id, voter_id, candidate_id) "
"SELECT e.election_id, v.voter_id, c.candidate_id "
"FROM elections e "
"JOIN voters v ON v.voter_id = ? "
"JOIN candidates c ON c.candidate_id = ? "
"AND c.constituency_id = v.constituency_id "
"AND c.election_id = e.election_id "
"WHERE e.election_id = ? "
"AND e.status = 'ACTIVE' "
"AND NOW() BETWEEN e.start_time AND e.end_time "
"AND v.is_verified = 1",

                [cb](const drogon::orm::Result& result)
                {
                    if (result.affectedRows() == 1)
                    {
                        Json::Value response;
                        response["success"] = true;
                        response["message"] =
                            "Vote recorded successfully!";

                        (*cb)(
                            HttpResponse::newHttpJsonResponse(response));
                    }
                    else
                    {
                        (*cb)(createErrorResponse(
                            "Voting unavailable. Check verification, election status and candidate constituency.",
                            k400BadRequest));
                    }
                },

                [cb](const drogon::orm::DrogonDbException&)
                {
                    (*cb)(createErrorResponse(
                        "Vote could not be recorded. You may have already voted.",
                        k409Conflict));
                },

                voterId,
                candidateId,
                electionId
            );
        },
        {Post}
    );

    // ======================================
    // 8. ELECTION RESULTS
    // GET /api/results?electionId=1
    // ======================================

    application.registerHandler(
        "/api/results",
        [](const HttpRequestPtr& req,
           std::function<void(const HttpResponsePtr&)>&& callback)
        {
            int electionId = 0;

            try
            {
                electionId = std::stoi(
                    req->getParameter("electionId"));
            }
            catch (...)
            {
                callback(createErrorResponse(
                    "A valid electionId is required.",
                    k400BadRequest));
                return;
            }

            if (electionId <= 0)
            {
                callback(createErrorResponse(
                    "Invalid election ID.",
                    k400BadRequest));
                return;
            }

            auto db = drogon::app().getDbClient();

            if (!db)
            {
                callback(createErrorResponse(
                    "Database unavailable.",
                    k500InternalServerError));
                return;
            }

            auto cb = std::make_shared<
                std::function<void(const HttpResponsePtr&)>
            >(std::move(callback));

            db->execSqlAsync(
                "SELECT c.candidate_id, c.full_name, "
                "COALESCE(p.party_name, 'Independent') AS party_name, "
                "COUNT(v.vote_id) AS total_votes "
                "FROM candidates c "
                "LEFT JOIN parties p ON p.party_id = c.party_id "
                "LEFT JOIN votes v "
                "ON v.candidate_id = c.candidate_id "
                "AND v.election_id = ? "
                "WHERE c.constituency_id IS NOT NULL "
                "GROUP BY c.candidate_id, c.full_name, p.party_name "
                "ORDER BY total_votes DESC",

                [cb](const drogon::orm::Result& result)
                {
                    Json::Value response;
                    Json::Value candidates(Json::arrayValue);

                    for (const auto& row : result)
                    {
                        Json::Value candidate;

                        candidate["candidateId"] =
                            row["candidate_id"].as<int>();

                        candidate["candidateName"] =
                            row["full_name"].as<std::string>();

                        candidate["partyName"] =
                            row["party_name"].as<std::string>();

                        candidate["totalVotes"] =
                            row["total_votes"].as<long long>();

                        candidates.append(candidate);
                    }

                    response["success"] = true;
                    response["electionResults"] = candidates;

                    (*cb)(
                        HttpResponse::newHttpJsonResponse(response));
                },

                [cb](const drogon::orm::DrogonDbException&)
                {
                    (*cb)(createErrorResponse(
                        "Could not retrieve election results.",
                        k500InternalServerError));
                },

                electionId
            );
        },
        {Get}
    );

    // ======================================
    // START SERVER
    // ======================================

    // ==========================================
    // START SERVER
    // ==========================================

    std::cout << "VoteSecure Backend Started!" << std::endl;
    std::cout << "Server running on port: "
              << port << std::endl;

    application
        .addListener("0.0.0.0", port)
        .setThreadNum(4)
        .run();

    return 0;
}