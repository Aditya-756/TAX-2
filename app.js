const OPENWEATHER_API_KEY = "YOUR_OPENWEATHERMAP_API_KEY";
const DEFAULT_CITY = "New York";
const SEARCH_DEBOUNCE_MS = 500;
const PARTICLE_COUNT = 42;

const elements = {
  app: document.querySelector(".app"),
  body: document.body,
  searchForm: document.getElementById("searchForm"),
  cityInput: document.getElementById("cityInput"),
  locationButton: document.getElementById("locationButton"),
  statusText: document.getElementById("statusText"),
  locationName: document.getElementById("locationName"),
  temperatureValue: document.getElementById("temperatureValue"),
  conditionText: document.getElementById("conditionText"),
  updatedAt: document.getElementById("updatedAt"),
  feelsLikeValue: document.getElementById("feelsLikeValue"),
  humidityValue: document.getElementById("humidityValue"),
  windValue: document.getElementById("windValue"),
  todayRangeValue: document.getElementById("todayRangeValue"),
  pressureValue: document.getElementById("pressureValue"),
  visibilityValue: document.getElementById("visibilityValue"),
  sunriseValue: document.getElementById("sunriseValue"),
  sunsetValue: document.getElementById("sunsetValue"),
  messageBox: document.getElementById("messageBox"),
  hourlyForecast: document.getElementById("hourlyForecast"),
  dailyForecast: document.getElementById("dailyForecast"),
  hourlyTemplate: document.getElementById("hourlyItemTemplate"),
  dailyTemplate: document.getElementById("dailyItemTemplate"),
  iconStage: document.getElementById("iconStage"),
  weatherParticles: document.getElementById("weatherParticles"),
  starsLayer: document.getElementById("starsLayer"),
  lightningFlash: document.querySelector(".lightning-flash"),
};

const state = {
  debounceTimer: null,
  lightningTimer: null,
};

// Keep the app usable even before a real API key is added.
function hasApiKey() {
  return OPENWEATHER_API_KEY && OPENWEATHER_API_KEY !== "YOUR_OPENWEATHERMAP_API_KEY";
}

function setStatus(message) {
  elements.statusText.textContent = message;
}

function setMessage(message, type = "") {
  elements.messageBox.textContent = message;
  elements.messageBox.classList.remove("is-error", "is-success");
  if (type) {
    elements.messageBox.classList.add(type);
  }
}

function setLoading(isLoading) {
  elements.app.classList.toggle("loading", isLoading);
}

function debounce(fn, delay) {
  return (...args) => {
    window.clearTimeout(state.debounceTimer);
    state.debounceTimer = window.setTimeout(() => fn(...args), delay);
  };
}

function formatTemp(value) {
  return `${Math.round(value)}${String.fromCharCode(176)}`;
}

function formatTime(unixSeconds, timezoneOffsetSeconds) {
  return new Date((unixSeconds + timezoneOffsetSeconds) * 1000).toUTCString().slice(17, 22);
}

function formatHourLabel(unixSeconds, timezoneOffsetSeconds) {
  const localDate = new Date((unixSeconds + timezoneOffsetSeconds) * 1000);
  return localDate.toLocaleTimeString("en-US", {
    hour: "numeric",
    hour12: true,
    timeZone: "UTC",
  });
}

function formatDayLabel(unixSeconds, timezoneOffsetSeconds) {
  const localDate = new Date((unixSeconds + timezoneOffsetSeconds) * 1000);
  return localDate.toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
}

function isNight(currentUnix, sunriseUnix, sunsetUnix) {
  return currentUnix < sunriseUnix || currentUnix > sunsetUnix;
}

// Map OpenWeather conditions into the app's visual themes and motion modes.
function getWeatherTheme(weatherMain, weatherId, night) {
  if (weatherId >= 200 && weatherId < 300) return "thunderstorm";
  if (weatherId >= 600 && weatherId < 700) return "snow";
  if (weatherId >= 500 && weatherId < 600) return "rain";
  if (weatherMain === "Clouds" || weatherId === 804) return "clouds";
  if (night) return "clear-night";
  return "clear-day";
}

function getIconEmoji(theme) {
  const icons = {
    "clear-day": "SUN",
    "clear-night": "MOON",
    clouds: "CLD",
    rain: "RAN",
    snow: "SNW",
    thunderstorm: "STM",
  };
  return icons[theme] || "SUN";
}

function clearChildren(node) {
  node.textContent = "";
}

function renderStars() {
  clearChildren(elements.starsLayer);
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < 40; index += 1) {
    const star = document.createElement("span");
    star.className = "particle star";
    star.style.left = `${Math.random() * 100}%`;
    star.style.top = `${Math.random() * 60}%`;
    star.style.animationDuration = `${2.6 + Math.random() * 3.4}s`;
    star.style.animationDelay = `${Math.random() * 4}s`;
    fragment.appendChild(star);
  }

  elements.starsLayer.appendChild(fragment);
}

function renderWeatherParticles(theme) {
  clearChildren(elements.weatherParticles);

  if (theme === "clear-day" || theme === "clear-night" || theme === "clouds") {
    return;
  }

  const fragment = document.createDocumentFragment();
  const type = theme === "snow" ? "snow" : "rain";

  for (let index = 0; index < PARTICLE_COUNT; index += 1) {
    const particle = document.createElement("span");
    particle.className = `particle ${type}`;
    particle.style.left = `${Math.random() * 100}%`;
    particle.style.animationDuration = `${theme === "snow" ? 7 + Math.random() * 6 : 0.8 + Math.random() * 0.9}s`;
    particle.style.animationDelay = `${Math.random() * 3}s`;
    particle.style.setProperty("--drift", `${-30 + Math.random() * 60}px`);
    if (type === "snow") {
      particle.style.opacity = `${0.45 + Math.random() * 0.45}`;
    }
    fragment.appendChild(particle);
  }

  elements.weatherParticles.appendChild(fragment);
}

function runLightning(theme) {
  window.clearInterval(state.lightningTimer);
  elements.lightningFlash.classList.remove("active");

  if (theme !== "thunderstorm" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  state.lightningTimer = window.setInterval(() => {
    elements.lightningFlash.classList.add("active");
    window.setTimeout(() => elements.lightningFlash.classList.remove("active"), 120);
  }, 3600);
}

function applyTheme(theme) {
  elements.body.dataset.theme = theme;
  elements.iconStage.dataset.icon = theme;
  renderWeatherParticles(theme);
  renderStars();
  elements.starsLayer.style.opacity = theme === "clear-night" || theme === "thunderstorm" ? "1" : "0";
  runLightning(theme);
}

// Animate the headline temperature so updates feel more alive than a hard swap.
function animateCounter(node, nextValue) {
  const finalValue = Number.isFinite(nextValue) ? Math.round(nextValue) : 0;
  const startValue = Number.parseInt(node.dataset.value || "0", 10);
  const duration = 900;
  const start = performance.now();

  function tick(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const currentValue = Math.round(startValue + (finalValue - startValue) * eased);
    node.textContent = `${currentValue}`;
    if (progress < 1) {
      window.requestAnimationFrame(tick);
    }
  }

  node.dataset.value = String(finalValue);
  window.requestAnimationFrame(tick);
}

function buildHourlyForecast(list, timezoneOffsetSeconds) {
  clearChildren(elements.hourlyForecast);

  list.slice(0, 8).forEach((entry) => {
    const node = elements.hourlyTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector(".hour-time").textContent = formatHourLabel(entry.dt, timezoneOffsetSeconds);
    node.querySelector(".hour-icon").textContent = getIconEmoji(
      getWeatherTheme(entry.weather[0].main, entry.weather[0].id, false)
    );
    node.querySelector(".hour-temp").textContent = formatTemp(entry.main.temp);
    node.querySelector(".hour-meta").textContent = `${Math.round(entry.pop * 100)}% rain`;
    elements.hourlyForecast.appendChild(node);
  });
}

function buildDailyForecast(list, timezoneOffsetSeconds) {
  clearChildren(elements.dailyForecast);
  const grouped = new Map();

  list.forEach((entry) => {
    const localDate = new Date((entry.dt + timezoneOffsetSeconds) * 1000);
    const key = `${localDate.getUTCFullYear()}-${localDate.getUTCMonth()}-${localDate.getUTCDate()}`;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key).push(entry);
  });

  Array.from(grouped.values())
    .slice(0, 5)
    .forEach((dayEntries) => {
      const middayEntry =
        dayEntries.find((entry) => {
          const hour = new Date((entry.dt + timezoneOffsetSeconds) * 1000).getUTCHours();
          return hour >= 12 && hour <= 15;
        }) || dayEntries[Math.floor(dayEntries.length / 2)];

      const minTemp = Math.min(...dayEntries.map((entry) => entry.main.temp_min));
      const maxTemp = Math.max(...dayEntries.map((entry) => entry.main.temp_max));
      const node = elements.dailyTemplate.content.firstElementChild.cloneNode(true);

      node.querySelector(".day-name").textContent = formatDayLabel(middayEntry.dt, timezoneOffsetSeconds);
      node.querySelector(".day-condition").textContent = middayEntry.weather[0].description;
      node.querySelector(".day-icon").textContent = getIconEmoji(
        getWeatherTheme(middayEntry.weather[0].main, middayEntry.weather[0].id, false)
      );
      node.querySelector(".day-temp").textContent = `${Math.round(maxTemp)}${String.fromCharCode(176)} / ${Math.round(minTemp)}${String.fromCharCode(176)}`;
      elements.dailyForecast.appendChild(node);
    });
}

function updateCurrentWeather(current, cityName, timezoneOffsetSeconds) {
  const night = isNight(current.dt, current.sys.sunrise, current.sys.sunset);
  const theme = getWeatherTheme(current.weather[0].main, current.weather[0].id, night);

  elements.locationName.textContent = `${cityName}, ${current.sys.country}`;
  animateCounter(elements.temperatureValue, current.main.temp);
  elements.conditionText.textContent = current.weather[0].description;
  elements.updatedAt.textContent = `Updated ${formatHourLabel(current.dt, timezoneOffsetSeconds)}`;
  elements.feelsLikeValue.textContent = formatTemp(current.main.feels_like);
  elements.humidityValue.textContent = `${current.main.humidity}%`;
  elements.windValue.textContent = `${Math.round(current.wind.speed * 3.6)} km/h`;
  elements.todayRangeValue.textContent = `${Math.round(current.main.temp_max)}${String.fromCharCode(176)} / ${Math.round(current.main.temp_min)}${String.fromCharCode(176)}`;
  elements.pressureValue.textContent = `${current.main.pressure} hPa`;
  elements.visibilityValue.textContent = `${(current.visibility / 1000).toFixed(1)} km`;
  elements.sunriseValue.textContent = formatTime(current.sys.sunrise, timezoneOffsetSeconds);
  elements.sunsetValue.textContent = formatTime(current.sys.sunset, timezoneOffsetSeconds);

  applyTheme(theme);
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("City not found. Try a different search term.");
    }
    throw new Error("Unable to fetch weather data right now.");
  }
  return response.json();
}

async function fetchWeatherByCity(city) {
  const trimmedCity = city.trim();
  if (!trimmedCity) {
    throw new Error("Enter a city name to search.");
  }

  // Use current weather first, then reuse the returned coordinates for forecast data.
  const currentUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(trimmedCity)}&appid=${OPENWEATHER_API_KEY}&units=metric`;
  const current = await fetchJson(currentUrl);
  const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${current.coord.lat}&lon=${current.coord.lon}&appid=${OPENWEATHER_API_KEY}&units=metric`;
  const forecast = await fetchJson(forecastUrl);

  return { current, forecast };
}

async function fetchWeatherByCoords(lat, lon) {
  const currentUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}&units=metric`;
  const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}&units=metric`;
  const [current, forecast] = await Promise.all([fetchJson(currentUrl), fetchJson(forecastUrl)]);
  return { current, forecast };
}

async function loadWeather(fetcher, statusMessage) {
  if (!hasApiKey()) {
    setMessage("Add your OpenWeatherMap API key at the top of app.js, then reload the app.", "is-error");
    setStatus("API key missing");
    return;
  }

  try {
    setLoading(true);
    setStatus(statusMessage);
    setMessage("Fetching live weather data...", "is-success");

    // Update all visible sections together so the weather change feels cohesive.
    const { current, forecast } = await fetcher();
    updateCurrentWeather(current, current.name, current.timezone);
    buildHourlyForecast(forecast.list, current.timezone);
    buildDailyForecast(forecast.list, current.timezone);

    setStatus(`Showing weather for ${current.name}`);
    setMessage("Live data synced successfully.", "is-success");
  } catch (error) {
    setMessage(error.message || "Something went wrong while fetching the weather.", "is-error");
    setStatus("Unable to load forecast");
  } finally {
    setLoading(false);
  }
}

function handleSearch(city) {
  loadWeather(() => fetchWeatherByCity(city), `Searching ${city}...`);
}

function requestCurrentLocation() {
  if (!navigator.geolocation) {
    setMessage("Geolocation is not supported in this browser.", "is-error");
    return;
  }

  setStatus("Finding your location...");
  navigator.geolocation.getCurrentPosition(
    (position) => {
      loadWeather(
        () => fetchWeatherByCoords(position.coords.latitude, position.coords.longitude),
        "Fetching weather for your current location..."
      );
    },
    () => {
      setMessage("Location access was denied. Search for a city instead.", "is-error");
      setStatus("Location permission denied");
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

const debouncedSearch = debounce((value) => {
  if (value.trim().length >= 3) {
    handleSearch(value);
  }
}, SEARCH_DEBOUNCE_MS);

elements.searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  handleSearch(elements.cityInput.value);
});

elements.cityInput.addEventListener("input", (event) => {
  const value = event.target.value;
  setStatus(value ? `Typing: ${value}` : "Search for a city or use your current location.");
  debouncedSearch(value);
});

elements.locationButton.addEventListener("click", requestCurrentLocation);

renderStars();
applyTheme("clear-day");
buildHourlyForecast(
  [
    { dt: Date.now() / 1000, main: { temp: 24 }, weather: [{ main: "Clear", id: 800 }], pop: 0.05 },
    { dt: Date.now() / 1000 + 3600, main: { temp: 23 }, weather: [{ main: "Clouds", id: 802 }], pop: 0.12 },
    { dt: Date.now() / 1000 + 7200, main: { temp: 22 }, weather: [{ main: "Rain", id: 501 }], pop: 0.54 },
    { dt: Date.now() / 1000 + 10800, main: { temp: 22 }, weather: [{ main: "Rain", id: 500 }], pop: 0.48 },
    { dt: Date.now() / 1000 + 14400, main: { temp: 21 }, weather: [{ main: "Clouds", id: 803 }], pop: 0.18 },
    { dt: Date.now() / 1000 + 18000, main: { temp: 20 }, weather: [{ main: "Clear", id: 800 }], pop: 0.02 },
    { dt: Date.now() / 1000 + 21600, main: { temp: 18 }, weather: [{ main: "Clear", id: 800 }], pop: 0.01 },
    { dt: Date.now() / 1000 + 25200, main: { temp: 17 }, weather: [{ main: "Clear", id: 800 }], pop: 0.0 },
  ],
  0
);
buildDailyForecast(
  Array.from({ length: 40 }, (_, index) => ({
    dt: Math.floor(Date.now() / 1000) + index * 10800,
    main: {
      temp: 20 + (index % 5),
      temp_min: 18 + (index % 4),
      temp_max: 24 + (index % 5),
    },
    weather: [
      {
        main: ["Clear", "Clouds", "Rain", "Snow"][index % 4],
        id: [800, 802, 500, 600][index % 4],
        description: ["clear sky", "soft clouds", "light rain", "snow flurries"][index % 4],
      },
    ],
    pop: 0.2,
  })),
  0
);

if (hasApiKey()) {
  loadWeather(() => fetchWeatherByCity(DEFAULT_CITY), `Loading ${DEFAULT_CITY} weather...`);
} else {
  setStatus("API key missing");
}
