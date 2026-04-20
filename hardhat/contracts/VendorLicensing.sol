// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title VendorLicensing
 * @dev Blockchain-based street vendor license management on Polygon Amoy Testnet
 * @author Municipal Authority System
 */
contract VendorLicensing {

    // ─── Enums ───────────────────────────────────────────────────────────────
    enum LicenseStatus { Pending, Active, Expired, Revoked }

    // ─── Structs ─────────────────────────────────────────────────────────────
    struct Vendor {
        address wallet;
        string  name;
        string  businessName;
        string  vendorType;   // e.g. "Food", "Clothing", "Electronics"
        string  location;
        bool    isRegistered;
    }

    struct License {
        uint256       licenseId;
        address       vendorWallet;
        string        licenseNumber;    // e.g. "PCMC-2024-00123"
        LicenseStatus status;
        uint256       issueDate;
        uint256       expiryDate;       // issueDate + 1 year
        uint8         foodSafetyRating; // 0–5, 0 = not rated
        string        rejectionReason;
    }

    // ─── State Variables ─────────────────────────────────────────────────────
    address public admin;

    mapping(address  => Vendor)  public vendors;
    mapping(uint256  => License) public licenses;
    mapping(address  => uint256) public vendorLicenseId;

    uint256 public licenseCounter;

    // ─── Events ──────────────────────────────────────────────────────────────
    event VendorRegistered        (address indexed wallet, string businessName, uint256 licenseId);
    event LicenseApproved         (uint256 indexed licenseId, address vendor, uint256 expiryDate);
    event LicenseRevoked          (uint256 indexed licenseId, address vendor);
    event LicenseRejected         (uint256 indexed licenseId, string reason);
    event LicenseExpired          (uint256 indexed licenseId);
    event FoodSafetyRatingUpdated (uint256 indexed licenseId, uint8 rating);

    // ─── Modifiers ───────────────────────────────────────────────────────────
    modifier onlyAdmin() {
        require(msg.sender == admin, "VendorLicensing: caller is not admin");
        _;
    }

    modifier licenseExists(uint256 licenseId) {
        require(licenseId > 0 && licenseId <= licenseCounter, "VendorLicensing: license does not exist");
        _;
    }

    // ─── Constructor ─────────────────────────────────────────────────────────
    constructor() {
        admin = msg.sender;
    }

    // ─── Public / External Functions ─────────────────────────────────────────

    /**
     * @dev Vendor submits a license application.
     *      Creates a Vendor record and a License with Pending status.
     */
    function registerVendor(
        string calldata name,
        string calldata businessName,
        string calldata vendorType,
        string calldata location
    ) external {
        // If already registered, only allow re-application when license is Revoked or Expired
        if (vendors[msg.sender].isRegistered) {
            uint256 existingId = vendorLicenseId[msg.sender];
            LicenseStatus existingStatus = licenses[existingId].status;
            require(
                existingStatus == LicenseStatus.Revoked || existingStatus == LicenseStatus.Expired,
                "VendorLicensing: already has an active or pending license"
            );
            // Clear old license so the slot can be reused
            delete licenses[existingId];
            delete vendorLicenseId[msg.sender];
        }

        require(bytes(name).length > 0,         "VendorLicensing: name required");
        require(bytes(businessName).length > 0,  "VendorLicensing: businessName required");
        require(bytes(vendorType).length > 0,    "VendorLicensing: vendorType required");
        require(bytes(location).length > 0,      "VendorLicensing: location required");

        // Create / update Vendor record
        vendors[msg.sender] = Vendor({
            wallet:       msg.sender,
            name:         name,
            businessName: businessName,
            vendorType:   vendorType,
            location:     location,
            isRegistered: true
        });

        // Create new License
        licenseCounter++;
        licenses[licenseCounter] = License({
            licenseId:        licenseCounter,
            vendorWallet:     msg.sender,
            licenseNumber:    "",
            status:           LicenseStatus.Pending,
            issueDate:        0,
            expiryDate:       0,
            foodSafetyRating: 0,
            rejectionReason:  ""
        });

        vendorLicenseId[msg.sender] = licenseCounter;

        emit VendorRegistered(msg.sender, businessName, licenseCounter);
    }

    /**
     * @dev Admin approves a pending license — sets Active, issueDate, expiryDate, licenseNumber.
     */
    function approveLicense(uint256 licenseId)
        external
        onlyAdmin
        licenseExists(licenseId)
    {
        License storage lic = licenses[licenseId];
        require(lic.status == LicenseStatus.Pending, "VendorLicensing: not pending");

        lic.status    = LicenseStatus.Active;
        lic.issueDate = block.timestamp;
        lic.expiryDate = block.timestamp + 365 days;

        // Generate license number: PCMC-<year>-<padded id>
        lic.licenseNumber = _buildLicenseNumber(licenseId);

        emit LicenseApproved(licenseId, lic.vendorWallet, lic.expiryDate);
    }

    /**
     * @dev Admin rejects a pending license.
     */
    function rejectLicense(uint256 licenseId, string calldata reason)
        external
        onlyAdmin
        licenseExists(licenseId)
    {
        License storage lic = licenses[licenseId];
        require(lic.status == LicenseStatus.Pending, "VendorLicensing: not pending");

        lic.status          = LicenseStatus.Revoked;
        lic.rejectionReason = reason;

        emit LicenseRejected(licenseId, reason);
    }

    /**
     * @dev Admin revokes an active license.
     */
    function revokeLicense(uint256 licenseId)
        external
        onlyAdmin
        licenseExists(licenseId)
    {
        License storage lic = licenses[licenseId];
        require(lic.status == LicenseStatus.Active, "VendorLicensing: not active");

        lic.status = LicenseStatus.Revoked;

        emit LicenseRevoked(licenseId, lic.vendorWallet);
    }

    /**
     * @dev Admin sets food safety rating (1–5).
     */
    function updateFoodSafetyRating(uint256 licenseId, uint8 rating)
        external
        onlyAdmin
        licenseExists(licenseId)
    {
        require(rating >= 1 && rating <= 5, "VendorLicensing: rating must be 1-5");
        License storage lic = licenses[licenseId];
        require(lic.status == LicenseStatus.Active, "VendorLicensing: license not active");

        lic.foodSafetyRating = rating;

        emit FoodSafetyRatingUpdated(licenseId, rating);
    }

    /**
     * @dev Public: expires a license if past expiryDate.
     */
    function checkAndExpireLicense(uint256 licenseId)
        external
        licenseExists(licenseId)
    {
        License storage lic = licenses[licenseId];
        if (lic.status == LicenseStatus.Active && block.timestamp > lic.expiryDate) {
            lic.status = LicenseStatus.Expired;
            emit LicenseExpired(licenseId);
        }
    }

    // ─── View Functions ───────────────────────────────────────────────────────

    function getLicenseByWallet(address wallet) external view returns (License memory) {
        uint256 id = vendorLicenseId[wallet];
        require(id > 0, "VendorLicensing: no license for wallet");
        return licenses[id];
    }

    function getLicenseById(uint256 id) external view licenseExists(id) returns (License memory) {
        return licenses[id];
    }

    function getVendorDetails(address wallet) external view returns (Vendor memory) {
        require(vendors[wallet].isRegistered, "VendorLicensing: vendor not found");
        return vendors[wallet];
    }

    function getAllLicenses() external view returns (uint256[] memory) {
        uint256[] memory ids = new uint256[](licenseCounter);
        for (uint256 i = 1; i <= licenseCounter; i++) {
            ids[i - 1] = i;
        }
        return ids;
    }

    // ─── Internal Helpers ─────────────────────────────────────────────────────

    function _buildLicenseNumber(uint256 id) internal view returns (string memory) {
        // PCMC-YYYY-NNNNN
        uint256 year = _getYear(block.timestamp);
        return string(abi.encodePacked("PCMC-", _uintToString(year), "-", _padded(id, 5)));
    }

    function _getYear(uint256 timestamp) internal pure returns (uint256) {
        // Simplified year calculation
        return 1970 + timestamp / 365 days;
    }

    function _uintToString(uint256 v) internal pure returns (string memory) {
        if (v == 0) return "0";
        uint256 len;
        uint256 temp = v;
        while (temp != 0) { len++; temp /= 10; }
        bytes memory buf = new bytes(len);
        while (v != 0) { buf[--len] = bytes1(uint8(48 + v % 10)); v /= 10; }
        return string(buf);
    }

    function _padded(uint256 v, uint256 width) internal pure returns (string memory) {
        string memory s = _uintToString(v);
        bytes memory sb = bytes(s);
        if (sb.length >= width) return s;
        bytes memory out = new bytes(width);
        uint256 pad = width - sb.length;
        for (uint256 i = 0; i < pad; i++) out[i] = "0";
        for (uint256 i = 0; i < sb.length; i++) out[pad + i] = sb[i];
        return string(out);
    }
}
