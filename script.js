
var services = [
    { name: "Hospital", description: "Book medical appointments", image: "https://images.unsplash.com/photo-1538108149393-fbbd81895907?w=600" },
    { name: "Restaurant", description: "Reserve your dining table", image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600" },
    { name: "Salon", description: "Hair and beauty appointments", image: "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=600" },
    { name: "Dental Clinic", description: "Schedule dental checkups", image: "https://images.unsplash.com/photo-1606811971618-4486d14f3f99?w=600" },
    { name: "Gym", description: "Book your fitness sessions", image: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600" },
    { name: "Car Service", description: "Schedule vehicle maintenance", image: "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=600" },
    { name: "Tutoring", description: "Arrange learning sessions", image: "https://images.unsplash.com/photo-1509062522246-3755977927d7?w=600" },
    { name: "Spa", description: "Book relaxation treatments", image: "https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=600" },
    { name: "Veterinary", description: "Book your pet's checkup", image: "https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?w=600" },
    { name: "Hotel", description: "Plan your hotel stay", image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=600" },
    { name: "Photography", description: "Arrange a photo session", image: "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?w=600" },
    { name: "Consultation", description: "Schedule professional advice", image: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=600" }
];

var servicesGrid = document.getElementById("servicesGrid");
var bookingsList = document.getElementById("bookingsList");
var selectedService = "";
var pendingBooking = null;
var bookingsCache = [];

function displayServices() {
    servicesGrid.innerHTML = "";

    services.forEach(function(service) {
        var card = document.createElement("div");
        card.className = "service-card";

        var image = document.createElement("img");
        image.src = service.image;
        image.alt = service.name;
        image.onerror = function() {
            this.src = "https://placehold.co/600x300/e5ede0/31553e?text=" + encodeURIComponent(service.name);
        };

        var info = document.createElement("div");
        info.className = "service-info";

        var heading = document.createElement("h3");
        heading.textContent = service.name;

        var description = document.createElement("p");
        description.textContent = service.description;

        var button = document.createElement("button");
        button.textContent = "Book Appointment";
        button.onclick = function() {
            chooseService(service.name);
        };

        info.appendChild(heading);
        info.appendChild(description);
        info.appendChild(button);

        card.appendChild(image);
        card.appendChild(info);
        servicesGrid.appendChild(card);
    });
}

function chooseService(service) {
    selectedService = service;
    document.getElementById("selectedService").value = service;
    document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
}

async function getBookings() {
    var response = await fetch("/api/bookings");

    if (!response.ok) {
        throw new Error("Unable to load appointments.");
    }

    bookingsCache = await response.json();
    return bookingsCache;
}

document.getElementById("bookingForm").addEventListener("submit", function(event) {
    event.preventDefault();

    if (!selectedService) {
        alert("Please choose a service first.");
        return;
    }

    var date = document.getElementById("appointmentDate").value;
    var time = document.getElementById("appointmentTime").value;

    var chosenDate = new Date(date + "T" + time);

    if (chosenDate <= new Date()) {
        alert("Please select a future date and time.");
        return;
    }

    pendingBooking = {
        name: document.getElementById("customerName").value,
        email: document.getElementById("customerEmail").value,
        service: selectedService,
        date: date,
        time: time,
        notes: document.getElementById("appointmentNotes").value,
        payment: "Pending"
    };

    document.getElementById("paymentDetails").textContent =
        pendingBooking.service + " appointment for " +
        pendingBooking.name + " on " + pendingBooking.date +
        " at " + pendingBooking.time + ".";

    document.getElementById("paymentModal").style.display = "flex";
});

async function completePayment() {
    if (!pendingBooking) {
        return;
    }

    var paymentButton = document.querySelector("#paymentModal button");

    try {
        pendingBooking.payment = document.getElementById("paymentMethod").value;

        var response = await fetch("/api/bookings", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(pendingBooking)
        });

        var result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Booking could not be saved.");
        }

        document.getElementById("paymentModal").style.display = "none";
        document.getElementById("bookingForm").reset();

        pendingBooking = null;
        selectedService = "";

        await displayBookings();

        alert("Your appointment has been booked successfully!");

        document.getElementById("bookings").scrollIntoView({
            behavior: "smooth"
        });
    } catch (error) {
        alert(error.message);
    }
}

function closePayment() {
    document.getElementById("paymentModal").style.display = "none";
}

async function displayBookings() {
    try {
        var bookings = await getBookings();
        bookingsList.innerHTML = "";

        if (bookings.length === 0) {
            bookingsList.innerHTML = "<p>You have no appointments yet. Explore our services to make your first booking.</p>";
        }

        bookings.forEach(function(booking) {
            var card = document.createElement("div");
            card.className = "booking-card";

            var heading = document.createElement("h3");
            heading.textContent = booking.service;

            var details = document.createElement("p");
            details.textContent = "Customer: " + booking.name +
                " | Date: " + booking.date +
                " | Time: " + booking.time;

            var payment = document.createElement("p");
            payment.textContent = "Payment method: " + booking.payment;

            var status = document.createElement("p");
            status.textContent = "Status: " + booking.status;

            var cancel = document.createElement("button");
            cancel.className = "cancel-button";
            cancel.textContent = "Cancel Booking";
            cancel.onclick = function() {
                cancelBooking(booking.id);
            };

            card.appendChild(heading);
            card.appendChild(details);
            card.appendChild(payment);
            card.appendChild(status);
            card.appendChild(cancel);

            bookingsList.appendChild(card);
        });

        updateDashboard(bookings);
    } catch (error) {
        bookingsList.innerHTML = "<p>Unable to load appointments. Please refresh the page.</p>";
        console.error(error);
    }
}

async function cancelBooking(id) {
    if (!confirm("Are you sure you want to cancel this appointment?")) {
        return;
    }

    try {
        var response = await fetch("/api/bookings/" + encodeURIComponent(id), {
            method: "DELETE"
        });

        var result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Unable to cancel booking.");
        }

        await displayBookings();
        alert("Your appointment has been cancelled.");
    } catch (error) {
        alert(error.message);
    }
}

function updateDashboard(bookings) {
    var now = new Date();

    var upcoming = bookings.filter(function(booking) {
        return new Date(booking.date + "T" + booking.time) >= now;
    });

    document.getElementById("totalBookings").textContent = bookings.length;
    document.getElementById("upcomingBookings").textContent = upcoming.length;

    var providerArea = document.getElementById("providerBookings");
    providerArea.innerHTML = "<h3>All Customer Appointments</h3>";

    if (bookings.length === 0) {
        providerArea.innerHTML += "<p>No customer appointments available yet.</p>";
        return;
    }

    bookings.forEach(function(booking) {
        var item = document.createElement("div");
        item.className = "booking-card";
        item.textContent = booking.service + " | " + booking.name +
            " | " + booking.date + " | " + booking.time;
        providerArea.appendChild(item);
    });
}

function saveAvailability() {
    var from = document.getElementById("availableFrom").value;
    var until = document.getElementById("availableUntil").value;

    if (!from || !until || from >= until) {
        alert("Please enter a valid availability time.");
        return;
    }

    localStorage.setItem("bookeaseAvailability", JSON.stringify({
        from: from,
        until: until
    }));

    document.getElementById("availabilityMessage").textContent =
        "Availability saved: " + from + " to " + until;
}

function findNearby() {
    if (!navigator.geolocation) {
        alert("Location services are not available on this device.");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        function(position) {
            var latitude = position.coords.latitude;
            var longitude = position.coords.longitude;

            var url = "https://www.google.com/maps/search/appointments+near+me/@" +
                latitude + "," + longitude + ",14z";

            window.open(url);
        },
        function() {
            alert("Location access was not granted. Please allow location access to find nearby services.");
        }
    );
}

function showProfile() {
    alert("Welcome to your BookEase profile!");
}

function loadAvailability() {
    var availability = JSON.parse(localStorage.getItem("bookeaseAvailability"));

    if (availability) {
        document.getElementById("availableFrom").value = availability.from;
        document.getElementById("availableUntil").value = availability.until;
        document.getElementById("availabilityMessage").textContent =
            "Your availability: " + availability.from + " to " + availability.until;
    }
}

displayServices();
displayBookings();
loadAvailability();

document.getElementById("appointmentDate").min =
    new Date().toISOString().split("T")[0];
