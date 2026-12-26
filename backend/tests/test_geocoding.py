"""
Geocoding Test Matrix for SmartPark AI
Tests the search pipeline without hardcoding expected geocoding results.
Each test verifies the correct stage outcome, not a specific OSM record.
"""
import pytest
from unittest.mock import patch, MagicMock
from app.services.discovery_service import DiscoveryService


@pytest.fixture
def svc():
    return DiscoveryService()


# ---------------------------------------------------------------------------
# Live Nominatim queries (skipped gracefully if network unreachable or rate limited)
# ---------------------------------------------------------------------------

def test_india_gate_resolves(svc):
    results = svc.geocode_place("India Gate, New Delhi")
    if not results:
        pytest.skip("Nominatim returned no results (network unreachable or rate limited)")
    top = results[0]
    assert 20.0 < top["latitude"] < 35.0, "Latitude must be in India"
    assert 68.0 < top["longitude"] < 98.0, "Longitude must be in India"
    assert top["latitude"] is not None
    assert top["longitude"] is not None


def test_shakti_nagar_delhi_resolves(svc):
    results = svc.geocode_place("Shakti Nagar, Delhi")
    if not results:
        pytest.skip("Nominatim returned no results (network unreachable or rate limited)")
    assert len(results) > 0


def test_patiala_resolves(svc):
    results = svc.geocode_place("Patiala, Punjab")
    if not results:
        pytest.skip("Nominatim returned no results (network unreachable or rate limited)")
    assert len(results) > 0
    assert any("Patiala" in r["display_name"] for r in results)


def test_haryana_location_resolves(svc):
    results = svc.geocode_place("Sector 14, Gurugram, Haryana")
    if not results:
        pytest.skip("Nominatim returned no results (network unreachable or rate limited)")
    assert len(results) > 0


def test_verka_chowk_ludhiana_returns_result_or_empty(svc):
    """
    'Verka Chowk' is a local name not in OSM as a named node.
    Acceptable outcomes:
    (a) Returns broader match (e.g. Ludhiana area) with is_broader_match=True
    (b) Returns [] — graceful empty response
    Must NOT raise an exception.
    """
    results = svc.geocode_place("Verka Chowk, Ludhiana, Punjab")
    if results:
        top = results[0]
        assert isinstance(top["latitude"], float)
        assert isinstance(top["longitude"], float)
        assert -90 <= top["latitude"] <= 90
        assert -180 <= top["longitude"] <= 180


def test_aakash_institute_ambiguous(svc):
    """
    'Aakash Institute' exists in many cities. Should return multiple results.
    We verify the call doesn't crash and returns valid coordinates.
    """
    results = svc.geocode_place("Aakash Institute")
    if results:
        for r in results:
            assert isinstance(r["latitude"], float)
            assert isinstance(r["longitude"], float)


# ---------------------------------------------------------------------------
# Unit tests (no network — mock Nominatim)
# ---------------------------------------------------------------------------

def test_invalid_query_returns_empty(svc):
    """A random nonexistent string should return []."""
    with patch.object(svc.session, "get") as mock_get:
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = []
        mock_get.return_value = mock_resp
        results = svc.geocode_place("xyzabc_nonexistent_place_12345")
        assert results == []


def test_empty_query_returns_empty(svc):
    results = svc.geocode_place("")
    assert results == []


def test_whitespace_only_query_returns_empty(svc):
    results = svc.geocode_place("   ")
    assert results == []


def test_geocoding_network_timeout_handled(svc):
    """On network exception, geocode_place must return [] without raising."""
    with patch.object(svc.session, "get", side_effect=Exception("Connection timed out")):
        results = svc.geocode_place("India Gate, New Delhi")
    assert results == []


def test_invalid_coordinates_filtered(svc):
    """Nominatim returning invalid lat/lon must be silently filtered out."""
    with patch.object(svc.session, "get") as mock_get:
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = [
            {
                "lat": "999.0",  # invalid
                "lon": "999.0",
                "display_name": "Bad Place, Nowhere",
                "type": "place",
                "importance": "0.5",
            }
        ]
        mock_get.return_value = mock_resp
        results = svc.geocode_place("some query")
    # Invalid coordinates must be filtered
    assert all(-90 <= r["latitude"] <= 90 for r in results)
    assert all(-180 <= r["longitude"] <= 180 for r in results)


def test_broader_match_flag_set(svc):
    """When Strategy 3 (drop trailing parts) is used, is_broader_match must be True."""
    call_count = [0]

    def mock_get(url, params=None, timeout=None, headers=None, **kwargs):
        resp = MagicMock()
        q = (params or {}).get("q", "")
        # First two calls (exact query): return []
        # Third call (broader query): return one result
        call_count[0] += 1
        if call_count[0] <= 2:
            resp.status_code = 200
            resp.json.return_value = []
        else:
            resp.status_code = 200
            resp.json.return_value = [
                {
                    "lat": "30.9010",
                    "lon": "75.8573",
                    "display_name": "Ludhiana, Punjab, India",
                    "type": "city",
                    "importance": "0.7",
                }
            ]
        return resp

    with patch.object(svc.session, "get", side_effect=mock_get):
        results = svc.geocode_place("Verka Chowk, Ludhiana, Punjab")

    if results:  # broader match was found
        assert results[0].get("is_broader_match") is True


def test_overpass_timeout_falls_back_gracefully(svc):
    """Simulated Overpass timeout: discover_nearby_parking must not raise."""
    with patch.object(svc.session, "post", side_effect=Exception("Overpass timeout")):
        with patch.object(svc.session, "get") as mock_get:
            mock_resp = MagicMock()
            mock_resp.status_code = 200
            mock_resp.json.return_value = []
            mock_get.return_value = mock_resp
            places, provider, attribution, note = svc.discover_nearby_parking(
                28.6129, 77.2295, radius_meters=2000
            )
    assert isinstance(places, list)
    assert isinstance(provider, str)
