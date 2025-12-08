var contacts = [];
var editingContactId = null;

// Regular expressions for validation
var reName = /^[A-Za-z\u0600-\u06FF\s]{2,50}$/; // letters (latin + arabic) and spaces, 2-50 chars
var reEgyptPhone = /^(?:\+20|0)?1[0125]\d{8}$/; // Egyptian numbers: 010,011,012,015 (allow optional +20 or leading 0)
var reEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // simple email validation

// When page loads
window.onload = function() {
    loadContacts();
    showContacts();
    updateStats();

    // button events
    document.getElementById('addContactBtn').onclick = function() {
        openAddModal();
    };
    document.getElementById('saveContactBtn').onclick = function() {
        saveContact();
    };
    document.getElementById('searchInput').oninput = function() {
        searchContacts();
    };
    document.getElementById('avatarInput').onchange = function() {
        changeAvatar();
    };

    // --- Immediate validation while typing ---
    var nameInput = document.getElementById('contactName');
    var phoneInput = document.getElementById('contactPhone');
    var emailInput = document.getElementById('contactEmail');

    if (nameInput) {
        nameInput.addEventListener('input', function() {
            validateNameInline();
        });
        nameInput.addEventListener('blur', function() {
            validateNameInline(true);
        });
    }

    if (phoneInput) {
        phoneInput.addEventListener('input', function() {
            validatePhoneInline();
            checkPhoneDuplicateInline(); // show inline duplicate message while typing
        });
        phoneInput.addEventListener('blur', function() {
            validatePhoneInline(true);
            checkPhoneDuplicateInline(true);
        });
    }

    if (emailInput) {
        emailInput.addEventListener('input', function() {
            validateEmailInline();
        });
        emailInput.addEventListener('blur', function() {
            validateEmailInline(true);
        });
    }
};

// --- Storage functions ---
function loadContacts() {
    var saved = localStorage.getItem('contacts');
    if (saved) {
        try {
            contacts = JSON.parse(saved);
        } catch (e) {
            contacts = [];
        }
    }
}

function saveToStorage() {
    localStorage.setItem('contacts', JSON.stringify(contacts));
}

// --- Modal open/edit ---
function openAddModal() {
    editingContactId = null;
    document.getElementById('modalTitle').textContent = 'Add New Contact';
    document.getElementById('contactForm').reset();
    document.getElementById('contactId').value = '';
    document.getElementById('avatarPath').value = '';

    clearInlineErrors(); // important to clear old errors

    var avatarPreview = document.getElementById('avatarPreview');
    avatarPreview.innerHTML = '<i class="fa-solid fa-user fs-2"></i>';
    avatarPreview.style.backgroundImage = '';

    var modal = new bootstrap.Modal(document.getElementById('contactModal'));
    modal.show();
}

function openEditContactModal(contactId) {
    var contact = null;
    for (var i = 0; i < contacts.length; i++) {
        if (contacts[i].id === contactId) {
            contact = contacts[i];
            break;
        }
    }

    if (!contact) return;

    editingContactId = contactId;
    document.getElementById('modalTitle').textContent = 'Edit Contact';
    document.getElementById('contactId').value = contact.id;
    document.getElementById('contactName').value = contact.name;
    document.getElementById('contactPhone').value = contact.phone;
    document.getElementById('contactEmail').value = contact.email || '';
    document.getElementById('contactAddress').value = contact.address || '';
    document.getElementById('contactGroup').value = contact.group || '';
    document.getElementById('contactNotes').value = contact.notes || '';
    document.getElementById('contactFavorite').checked = contact.isFavorite || false;
    document.getElementById('contactEmergency').checked = contact.isEmergency || false;
    document.getElementById('avatarPath').value = contact.avatar || '';

    clearInlineErrors();

    var avatarPreview = document.getElementById('avatarPreview');
    if (contact.avatar) {
        avatarPreview.style.backgroundImage = 'url(' + contact.avatar + ')';
        avatarPreview.innerHTML = '';
    } else {
        avatarPreview.style.backgroundImage = '';
        avatarPreview.innerHTML = getInitials(contact.name);
    }

    var modal = new bootstrap.Modal(document.getElementById('contactModal'));
    modal.show();
}

// --- Validation helpers (inline) ---
function showInlineError(inputEl, errorElId, message) {
    if (!inputEl) return;
    inputEl.classList.add('is-invalid');
    var err = document.getElementById(errorElId);
    if (err) {
        err.textContent = message;
        err.style.display = 'block';
    }
}

function clearInlineError(inputEl, errorElId) {
    if (!inputEl) return;
    inputEl.classList.remove('is-invalid');
    var err = document.getElementById(errorElId);
    if (err) {
        err.textContent = '';
        err.style.display = 'none';
    }
}

function clearInlineErrors() {
    var nameInput = document.getElementById('contactName');
    var phoneInput = document.getElementById('contactPhone');
    var emailInput = document.getElementById('contactEmail');

    clearInlineError(nameInput, 'contactNameError');
    clearInlineError(phoneInput, 'contactPhoneError');
    clearInlineError(emailInput, 'contactEmailError');
}

// validate single fields (returns boolean)
function validateNameInline(forceMessage) {
    var nameInput = document.getElementById('contactName');
    var val = nameInput.value.trim();
    if (val === '') {
        if (forceMessage) showInlineError(nameInput, 'contactNameError', 'Name should contain only letters and spaces (2-50 characters)');
        else clearInlineError(nameInput, 'contactNameError');
        return false;
    }
    if (!reName.test(val)) {
        showInlineError(nameInput, 'contactNameError', 'Name should contain only letters and spaces (2-50 characters)');
        return false;
    }
    clearInlineError(nameInput, 'contactNameError');
    return true;
}

function validatePhoneInline(forceMessage) {
    var phoneInput = document.getElementById('contactPhone');
    var val = phoneInput.value.trim();
    if (val === '') {
        if (forceMessage) showInlineError(phoneInput, 'contactPhoneError', 'Please enter a valid Egyptian phone number');
        else clearInlineError(phoneInput, 'contactPhoneError');
        return false;
    }
    if (!reEgyptPhone.test(val)) {
        showInlineError(phoneInput, 'contactPhoneError', 'Please enter a valid Egyptian phone number');
        return false;
    }
    clearInlineError(phoneInput, 'contactPhoneError');
    return true;
}

function validateEmailInline(forceMessage) {
    var emailInput = document.getElementById('contactEmail');
    var val = emailInput.value.trim();
    if (val === '') {
        // email is optional in your form; clear error if empty
        clearInlineError(emailInput, 'contactEmailError');
        return true;
    }
    if (!reEmail.test(val)) {
        showInlineError(emailInput, 'contactEmailError', 'Please enter a valid email address');
        return false;
    }
    clearInlineError(emailInput, 'contactEmailError');
    return true;
}

// --- Duplicate phone helpers ---
// returns true if phone exists in contacts (excluding optional excludeId)
function isPhoneDuplicate(phone, excludeId) {
    if (!phone) return false;
    for (var i = 0; i < contacts.length; i++) {
        if (contacts[i].phone === phone) {
            if (excludeId && contacts[i].id === excludeId) continue;
            return true;
        }
    }
    return false;
}

// Inline duplicate check: show inline message while typing (no Swal here)
function checkPhoneDuplicateInline(forceMessage) {
    var phoneInput = document.getElementById('contactPhone');
    var val = phoneInput.value.trim();
    if (val === '') {
        clearInlineError(phoneInput, 'contactPhoneError');
        return false;
    }

    // only check duplicate if format is valid
    if (!reEgyptPhone.test(val)) {
        // leave format validation to validatePhoneInline
        return false;
    }

    var excludeId = editingContactId || null;
    if (isPhoneDuplicate(val, excludeId)) {
        showInlineError(phoneInput, 'contactPhoneError', 'This phone number already exists');
        return true;
    } else {
        clearInlineError(phoneInput, 'contactPhoneError');
        return false;
    }
}

// validate all before saving (returns boolean)
function validateAllBeforeSave() {
    var validName = validateNameInline(true);
    var validPhone = validatePhoneInline(true);
    var validEmail = validateEmailInline(true);

    return validName && validPhone && validEmail;
}

// --- Save contact (uses validation + duplicate check with Swal in English) ---
function saveContact() {
    // inline validation
    if (!validateAllBeforeSave()) {
        // focus first invalid
        if (document.getElementById('contactName').classList.contains('is-invalid')) {
            document.getElementById('contactName').focus();
        } else if (document.getElementById('contactPhone').classList.contains('is-invalid')) {
            document.getElementById('contactPhone').focus();
        } else if (document.getElementById('contactEmail').classList.contains('is-invalid')) {
            document.getElementById('contactEmail').focus();
        }

        
        Swal.fire({
            icon: 'error',
            title: 'Validation Error',
            text: 'Please fix the highlighted fields before saving.',
            confirmButtonColor: '#7c3aed'
        });
        return;
    }

    var name = document.getElementById('contactName').value.trim();
    var phone = document.getElementById('contactPhone').value.trim();
    var email = document.getElementById('contactEmail').value.trim();
    var address = document.getElementById('contactAddress').value.trim();
    var group = document.getElementById('contactGroup').value;
    var notes = document.getElementById('contactNotes').value.trim();
    var isFavorite = document.getElementById('contactFavorite').checked;
    var isEmergency = document.getElementById('contactEmergency').checked;
    var avatar = document.getElementById('avatarPath').value;

    // --- DUPLICATE CHECK ON SAVE (Swal in English) ---
    var excludeId = editingContactId || null;
    if (isPhoneDuplicate(phone, excludeId)) {
        Swal.fire({
            icon: 'warning',
            title: 'Duplicate Phone Number',
            text: 'This phone number already exists in your contacts.',
            confirmButtonColor: '#7c3aed'
        });
        // show inline error as well
        var phoneInput = document.getElementById('contactPhone');
        showInlineError(phoneInput, 'contactPhoneError', 'This phone number already exists');
        return; 
    }

    if (editingContactId) {
        for (var i = 0; i < contacts.length; i++) {
            if (contacts[i].id === editingContactId) {
                contacts[i].name = name;
                contacts[i].phone = phone;
                contacts[i].email = email;
                contacts[i].address = address;
                contacts[i].group = group;
                contacts[i].notes = notes;
                contacts[i].isFavorite = isFavorite;
                contacts[i].isEmergency = isEmergency;
                contacts[i].avatar = avatar;
                break;
            }
        }
    } else {
        var newContact = {
            id: Date.now().toString(),
            name: name,
            phone: phone,
            email: email,
            address: address,
            group: group,
            notes: notes,
            isFavorite: isFavorite,
            isEmergency: isEmergency,
            avatar: avatar
        };
        contacts.push(newContact);
    }

    saveToStorage();
    showContacts();
    updateStats();

    var modal = bootstrap.Modal.getInstance(document.getElementById('contactModal'));
    if (modal) modal.hide();

    Swal.fire({
        icon: 'success',
        title: editingContactId ? 'Contact Updated!' : 'Contact Added!',
        text: `${name} has been saved successfully!`,
        timer: 2000,
        showConfirmButton: false
    });
    clearInlineErrors();
}

function deleteContact(contactId) {
    var contact = null;
    for (var i = 0; i < contacts.length; i++) {
        if (contacts[i].id === contactId) {
            contact = contacts[i];
            break;
        }
    }

    if (!contact) return;

    Swal.fire({
        title: 'Delete Contact?',
        text: `Are you sure you want to delete ${contact.name}?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#6b7280',
        confirmButtonText: 'Yes, delete it!',
        cancelButtonText: 'Cancel'
    }).then(function(result) {
        if (result.isConfirmed) {
            var newContacts = [];
            for (var i = 0; i < contacts.length; i++) {
                if (contacts[i].id !== contactId) {
                    newContacts.push(contacts[i]);
                }
            }
            contacts = newContacts;

            saveToStorage();
            showContacts();
            updateStats();

            Swal.fire({
                icon: 'success',
                title: 'Deleted!',
                text: `${contact.name} has been deleted`,
                timer: 2000,
                showConfirmButton: false
            });
        }
    });
}

function toggleFavorite(contactId) {
    for (var i = 0; i < contacts.length; i++) {
        if (contacts[i].id === contactId) {
            contacts[i].isFavorite = !contacts[i].isFavorite;

            saveToStorage();
            showContacts();
            updateStats();
            break;
        }
    }
}

function toggleEmergency(contactId) {
    for (var i = 0; i < contacts.length; i++) {
        if (contacts[i].id === contactId) {
            contacts[i].isEmergency = !contacts[i].isEmergency;

            saveToStorage();
            showContacts();
            updateStats();
            break;
        }
    }
}

function showContacts() {
    var container = document.getElementById('contactsContainer');

    if (contacts.length === 0) {
        container.innerHTML = `
            <div class="col-12 text-center py-5">
                <div class="d-inline-flex align-items-center justify-content-center bg-light rounded-4 mb-3" style="width: 80px; height: 80px;">
                    <i class="fa-solid fa-address-book text-secondary" style="font-size: 2.5rem;"></i>
                </div>
                <h5 class="fw-semibold mb-2" style="color: #1a1a1a;">No contacts found</h5>
                <p class="text-muted mb-0">Click "Add Contact" to get started</p>
            </div>
        `;
        showSidebars();
        return;
    }

    var content = '';
    for (var i = 0; i < contacts.length; i++) {
        var contact = contacts[i];

        var starIcon = '';
        if (contact.isFavorite) {
            starIcon = '<i class="fa-solid fa-star"></i>';
        } else {
            starIcon = '<i class="fa-regular fa-star"></i>';
        }

        var heartIcon = '';
        if (contact.isEmergency) {
            heartIcon = '<i class="fa-solid fa-heart-pulse"></i>';
        } else {
            heartIcon = '<i class="fa-solid fa-heart"></i>';
        }

        content += `
            <div class="col-12 col-md-6">
                <div class="contact-card">
                    <div class="d-flex align-items-start gap-3 mb-3">
                        <div class="contact-avatar d-flex align-items-center justify-content-center position-relative" ${contact.avatar ? `style="background: none;"` : ''}>
                            ${contact.avatar ? `<img src="${contact.avatar}" alt="${contact.name}" class="w-100 h-100 object-fit-cover">` : getInitials(contact.name)}
                            <div class="avatar-badges">
                                ${contact.isFavorite ? '<div class="avatar-badge avatar-badge-favorite"><i class="fa-solid fa-star"></i></div>' : ''}
                                ${contact.isEmergency ? '<div class="avatar-badge avatar-badge-emergency"><i class="fa-solid fa-heart-pulse"></i></div>' : ''}
                            </div>
                        </div>
                        <div class="flex-grow-1" style="min-width: 0;">
                            <h5 class="contact-name">${contact.name}</h5>
                            <div class="contact-info">
                                <i class="fa-solid fa-phone icon-phone"></i>
                                <span>${contact.phone}</span>
                            </div>
                            ${contact.email ? `
                                <div class="contact-info">
                                    <i class="fa-solid fa-envelope icon-email"></i>
                                    <span>${contact.email}</span>
                                </div>
                            ` : ''}
                            ${contact.address ? `
                                <div class="contact-info">
                                    <i class="fa-solid fa-location-dot icon-location"></i>
                                    <span>${contact.address}</span>
                                </div>
                            ` : ''}
                        </div>
                    </div>

                    ${contact.group ? `<span class="contact-group group-${contact.group}">${capitalizeFirst(contact.group)}</span>` : ''}

                    <div class="contact-actions">
                        <button class="btn-contact-action btn-call" onclick="window.location.href='tel:${contact.phone}'">
                            <i class="fa-solid fa-phone"></i>
                        </button>
                        <button class="btn-contact-action btn-email" onclick="window.location.href='mailto:${contact.email || ''}'">
                            <i class="fa-solid fa-envelope"></i>
                        </button>
                        <button class="btn-contact-action btn-favorite ${contact.isFavorite ? 'active' : ''}" onclick="toggleFavorite('${contact.id}')">
                            ${starIcon}
                        </button>
                        <button class="btn-contact-action btn-emergency ${contact.isEmergency ? 'active' : ''}" onclick="toggleEmergency('${contact.id}')">
                            ${heartIcon}
                        </button>
                        <button class="btn-contact-action btn-edit" onclick="openEditContactModal('${contact.id}')">
                            <i class="fa-solid fa-pen"></i>
                        </button>
                        <button class="btn-contact-action btn-delete" onclick="deleteContact('${contact.id}')">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    container.innerHTML = content;
    showSidebars();
}

function showSidebars() {
    var favorites = [];
    var emergency = [];

    for (var i = 0; i < contacts.length; i++) {
        if (contacts[i].isFavorite) {
            favorites.push(contacts[i]);
        }
        if (contacts[i].isEmergency) {
            emergency.push(contacts[i]);
        }
    }

    var favContainer = document.getElementById('favoritesContainer');
    if (favorites.length === 0) {
        favContainer.innerHTML = '<p class="mb-0">No favorites yet</p>';
    } else {
        var content = '';
        for (var i = 0; i < favorites.length; i++) {
            content += createSidebarHTML(favorites[i], false);
        }
        favContainer.innerHTML = content;
    }

    var emergContainer = document.getElementById('emergencyContainer');
    if (emergency.length === 0) {
        emergContainer.innerHTML = '<p class="mb-0">No emergency contacts</p>';
    } else {
        var content = '';
        for (var i = 0; i < emergency.length; i++) {
            content += createSidebarHTML(emergency[i], true);
        }
        emergContainer.innerHTML = content;
    }
}

function createSidebarHTML(contact, isEmergency) {
    return `
        <div class="sidebar-contact">
            <div class="d-flex align-items-center gap-3">
                <div class="sidebar-contact-avatar d-flex align-items-center justify-content-center" ${contact.avatar ? `style="background: none;"` : ''}>
                    ${contact.avatar ? `<img src="${contact.avatar}" alt="${contact.name}" class="w-100 h-100 object-fit-cover">` : getInitials(contact.name)}
                </div>
                <div class="flex-grow-1" style="min-width: 0;">
                    <h6 class="sidebar-contact-name mb-0">${contact.name}</h6>
                    <p class="sidebar-contact-phone mb-0">${contact.phone}</p>
                </div>
                <button class="btn-quick-call ${isEmergency ? 'emergency' : ''} d-flex align-items-center justify-content-center" onclick="window.location.href='tel:${contact.phone}'">
                    <i class="fa-solid fa-phone"></i>
                </button>
            </div>
        </div>
    `;
}

function updateStats() {
    var total = contacts.length;
    var favCount = 0;
    var emergCount = 0;

    for (var i = 0; i < contacts.length; i++) {
        if (contacts[i].isFavorite) favCount++;
        if (contacts[i].isEmergency) emergCount++;
    }

    document.getElementById('totalCount').textContent = total;
    document.getElementById('favoritesCount').textContent = favCount;
    document.getElementById('emergencyCount').textContent = emergCount;
}

function searchContacts() {
    var searchTerm = document.getElementById('searchInput').value.toLowerCase().trim();

    if (searchTerm === '') {
        showContacts();
        return;
    }

    var filtered = [];
    for (var i = 0; i < contacts.length; i++) {
        var contact = contacts[i];
        if (contact.name.toLowerCase().indexOf(searchTerm) !== -1 ||
            contact.phone.indexOf(searchTerm) !== -1 ||
            (contact.email && contact.email.toLowerCase().indexOf(searchTerm) !== -1)) {
            filtered.push(contact);
        }
    }

    var tempContacts = contacts;
    contacts = filtered;
    showContacts();
    contacts = tempContacts;
}

function changeAvatar() {
    var file = document.getElementById('avatarInput').files[0];
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function(e) {
        var avatarPreview = document.getElementById('avatarPreview');
        avatarPreview.style.backgroundImage = 'url(' + e.target.result + ')';
        avatarPreview.innerHTML = '';
        document.getElementById('avatarPath').value = e.target.result;
    };
    reader.readAsDataURL(file);
}

function getInitials(name) {
    if (!name) return '<i class="fa-solid fa-user"></i>';
    var words = name.trim().split(' ').filter(Boolean);
    if (words.length === 1) {
        return '<div style="font-weight:700;font-size:1.15rem;color:#fff;">' + words[0].charAt(0).toUpperCase() + '</div>';
    }
    return '<div style="font-weight:700;font-size:1.15rem;color:#fff;">' + (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase() + '</div>';
}

function capitalizeFirst(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}
