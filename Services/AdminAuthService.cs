using System.Security.Cryptography;
using System.Text;

namespace HamzaStor.Services;

/// <summary>
/// Stateless HMAC-SHA256 token issuer and validator for admin endpoints.
/// </summary>
public sealed class AdminAuthService
{
    private readonly byte[] _secretKey = RandomNumberGenerator.GetBytes(32);

    /// <summary>
    /// Creates a signed token valid for 24 hours.
    /// </summary>
    public string IssueToken()
    {
        var expiresAt = DateTimeOffset.UtcNow.AddHours(24).ToUnixTimeSeconds();
        var payload = $"admin:{expiresAt}";
        var signature = ComputeSignature(payload);
        var raw = $"{payload}:{signature}";
        return Convert.ToBase64String(Encoding.UTF8.GetBytes(raw));
    }

    /// <summary>
    /// Validates a bearer token from an incoming HTTP request.
    /// </summary>
    public bool ValidateRequest(HttpRequest request)
    {
        if (!request.Headers.TryGetValue("Authorization", out var header))
        {
            return false;
        }

        var value = header.ToString();
        if (!value.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        var token = value["Bearer ".Length..].Trim();
        return ValidateToken(token);
    }

    private bool ValidateToken(string token)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return false;
        }

        try
        {
            var decoded = Encoding.UTF8.GetString(Convert.FromBase64String(token));
            var parts = decoded.Split(':');
            if (parts.Length != 3 || parts[0] != "admin")
            {
                return false;
            }

            if (!long.TryParse(parts[1], out var expiresAt))
            {
                return false;
            }

            if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > expiresAt)
            {
                return false;
            }

            var payload = $"{parts[0]}:{parts[1]}";
            var expected = ComputeSignature(payload);
            return CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(parts[2]),
                Encoding.UTF8.GetBytes(expected)
            );
        }
        catch
        {
            return false;
        }
    }

    private string ComputeSignature(string payload)
    {
        using var hmac = new HMACSHA256(_secretKey);
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(payload));
        return Convert.ToHexString(hash);
    }
}
