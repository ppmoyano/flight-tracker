function getLocalDate(offsetDays = 0) {
    const date = new Date();
    date.setDate(date.getDate() + offsetDays);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function createDateInTimezone(dateString, hour, minute, timezone) {
    const [year, month, day] = dateString.split('-').map(Number);
    const targetUtc = Date.UTC(year, month - 1, day, hour, minute);
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    });

    let result = targetUtc;
    for (let i = 0; i < 2; i++) {
        const parts = Object.fromEntries(formatter.formatToParts(new Date(result))
            .filter(part => part.type !== 'literal')
            .map(part => [part.type, Number(part.value)]));
        const representedUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
        result += targetUtc - representedUtc;
    }

    return new Date(result);
}

function getFlights() {
    const today = getLocalDate();
    const tomorrow = getLocalDate(1);
    const ux122Departure = createDateInTimezone(today, 12, 0, 'America/Argentina/Cordoba');
    const ux7701Departure = createDateInTimezone(tomorrow, 7, 30, 'Europe/Madrid');

    return {
        UX122: {
            number: 'UX122',
            from: { code: 'COR', name: 'Córdoba, ARG', timezone: 'America/Argentina/Cordoba' },
            to: { code: 'MAD', name: 'Madrid', timezone: 'Europe/Madrid' },
            departure: ux122Departure,
            arrival: new Date(ux122Departure.getTime() + 720 * 60 * 1000),
            duration: 720
        },
        UX7701: {
            number: 'UX7701',
            from: { code: 'MAD', name: 'Madrid', timezone: 'Europe/Madrid' },
            to: { code: 'BCN', name: 'Barcelona', timezone: 'Europe/Madrid' },
            departure: ux7701Departure,
            arrival: new Date(ux7701Departure.getTime() + 85 * 60 * 1000),
            duration: 85
        }
    };
}

function updateFlightDates() {
    const today = getLocalDate();
    const tomorrow = getLocalDate(1);
    const dateOptions = { day: 'numeric', month: 'long', year: 'numeric' };
    const formatDate = date => new Intl.DateTimeFormat('es-ES', dateOptions).format(
        new Date(`${date}T12:00:00`)
    );
    const subtitle = document.getElementById('flight-dates');
    if (subtitle) {
        subtitle.textContent = `UX122: ${formatDate(today)} · UX7701: ${formatDate(tomorrow)}`;
    }
}

// Get user's timezone
function getUserTimezone() {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

// Format time for display
function formatTime(date, timezone) {
    return new Intl.DateTimeFormat('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: timezone,
        timeZoneName: 'short'
    }).format(date);
}

// Calculate time difference
function getTimeDifference(targetDate) {
    const now = new Date();
    const diff = targetDate - now;
    return diff;
}

// Format countdown display
function formatCountdown(milliseconds) {
    if (milliseconds < 0) {
        return 'En curso';
    }

    const totalSeconds = Math.floor(milliseconds / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (days > 0) {
        return `${days}d ${hours}h ${minutes}m`;
    } else if (hours > 0) {
        return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
        return `${minutes}m ${seconds}s`;
    } else {
        return `${seconds}s`;
    }
}

// Determine flight status
function getFlightStatus(flight) {
    const now = new Date();
    const timeUntilDeparture = flight.departure - now;
    const timeUntilArrival = flight.arrival - now;

    // Already landed
    if (timeUntilArrival < 0) {
        return { status: 'landed', text: 'Aterrizó' };
    }

    // In flight
    if (timeUntilDeparture < 0 && timeUntilArrival > 0) {
        return { status: 'in-flight', text: 'En vuelo' };
    }

    // Boarding (30 minutes before departure)
    if (timeUntilDeparture > 0 && timeUntilDeparture < 30 * 60 * 1000) {
        return { status: 'boarding', text: 'Abordando' };
    }

    // Scheduled
    return { status: 'scheduled', text: 'Programado' };
}

// Calculate flight progress percentage
function getFlightProgress(flight) {
    const now = new Date();
    const totalDuration = flight.arrival - flight.departure;
    const elapsed = now - flight.departure;

    if (elapsed < 0) return 0;
    if (elapsed > totalDuration) return 100;

    return Math.min(100, Math.max(0, (elapsed / totalDuration) * 100));
}

// Get point on quadratic bezier curve
function getPointOnCurve(t, p0, p1, p2) {
    const x = Math.pow(1 - t, 2) * p0.x + 2 * (1 - t) * t * p1.x + Math.pow(t, 2) * p2.x;
    const y = Math.pow(1 - t, 2) * p0.y + 2 * (1 - t) * t * p1.y + Math.pow(t, 2) * p2.y;
    return { x, y };
}

// Update plane position on SVG path
function updatePlanePosition(flightNumber, progress) {
    const plane = document.getElementById(`plane-${flightNumber.toLowerCase()}`);
    if (!plane) return;

    // Define curve points based on flight
    let p0, p1, p2;
    if (flightNumber === 'UX122') {
        p0 = { x: 10, y: 30 };
        p1 = { x: 100, y: 45 };
        p2 = { x: 190, y: 30 };
    } else {
        p0 = { x: 10, y: 30 };
        p1 = { x: 100, y: 10 };
        p2 = { x: 190, y: 30 };
    }

    const t = progress / 100;
    const point = getPointOnCurve(t, p0, p1, p2);

    plane.setAttribute('cx', point.x);
    plane.setAttribute('cy', point.y);
}

// Update SVG path progress
function updatePathProgress(flightNumber, progress) {
    const path = document.getElementById(`progress-path-${flightNumber.toLowerCase()}`);
    if (!path) return;

    const length = path.getTotalLength();
    const dashArray = `${(length * progress) / 100},${length}`;
    path.style.strokeDasharray = dashArray;
}

// Update single flight display
function updateFlight(flightNumber, flight) {
    const status = getFlightStatus(flight);
    const progress = getFlightProgress(flight);
    const now = new Date();

    const departureElement = document.getElementById(`departure-${flightNumber.toLowerCase()}`);
    const arrivalElement = document.getElementById(`arrival-${flightNumber.toLowerCase()}`);
    if (departureElement) departureElement.textContent = formatTime(flight.departure, flight.from.timezone);
    if (arrivalElement) arrivalElement.textContent = formatTime(flight.arrival, flight.to.timezone);

    // Update status
    const statusElement = document.getElementById(`status-${flightNumber.toLowerCase()}`);
    if (statusElement) {
        statusElement.className = `flight-status ${status.status}`;
        statusElement.querySelector('.status-text').textContent = status.text;
    }

    // Update countdown with descriptive messages
    const countdownElement = document.getElementById(`countdown-${flightNumber.toLowerCase()}`);
    const countdownLabelElement = document.getElementById(`countdown-label-${flightNumber.toLowerCase()}`);

    if (countdownElement && countdownLabelElement) {
        const timeUntilDeparture = flight.departure - now;
        const timeUntilArrival = flight.arrival - now;

        if (status.status === 'landed') {
            // Flight has landed
            countdownLabelElement.textContent = '';
            countdownElement.textContent = 'Vuelo en destino';
        } else if (status.status === 'in-flight') {
            // Flight has taken off but not landed
            countdownLabelElement.textContent = 'Ha despegado';
            countdownElement.textContent = `Faltan ${formatCountdown(timeUntilArrival)} para que aterrice`;
        } else {
            // Flight hasn't taken off yet
            countdownLabelElement.textContent = '';
            const departureTime = formatCountdown(timeUntilDeparture);
            const arrivalTime = formatCountdown(timeUntilArrival);
            countdownElement.innerHTML = `Faltan <strong>${departureTime}</strong> para que despegue<br>y <strong>${arrivalTime}</strong> para que aterrice`;
        }
    }

    // Update progress bar
    const progressBar = document.getElementById(`progress-bar-${flightNumber.toLowerCase()}`);
    if (progressBar) {
        progressBar.style.width = `${progress}%`;
    }

    // Update plane position and path
    updatePlanePosition(flightNumber, progress);
    updatePathProgress(flightNumber, progress);
}

// Update timezone info
function updateTimezoneInfo() {
    const timezoneElement = document.getElementById('timezoneInfo');
    if (timezoneElement) {
        const userTz = getUserTimezone();
        const now = new Date();
        const timeString = new Intl.DateTimeFormat('es-ES', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            timeZone: userTz,
            timeZoneName: 'short'
        }).format(now);
        timezoneElement.textContent = `Tu hora local: ${timeString}`;
    }
}

// Main update function
function updateAllFlights() {
    const flights = getFlights();
    updateFlightDates();
    updateFlight('UX122', flights.UX122);
    updateFlight('UX7701', flights.UX7701);
    updateTimezoneInfo();
}

// Initialize app
function init() {
    updateAllFlights();

    // Update every second for smooth countdown
    setInterval(updateAllFlights, 1000);

    // Register service worker for PWA
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js')
            .then(reg => console.log('Service Worker registered'))
            .catch(err => console.log('Service Worker registration failed:', err));
    }
}

// Start when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
