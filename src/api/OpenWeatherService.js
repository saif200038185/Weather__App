// Using Open-Meteo API (100% free, no API key required)
// Geocoding: https://open-meteo.com/en/docs/geocoding-api
// Weather:   https://open-meteo.com/en/docs

const WMO_CODES = {
  0:  { description: 'clear sky',                    icon: '01' },
  1:  { description: 'few clouds',                   icon: '02' },
  2:  { description: 'scattered clouds',             icon: '03' },
  3:  { description: 'overcast clouds',              icon: '04' },
  45: { description: 'fog',                          icon: '50' },
  48: { description: 'fog',                          icon: '50' },
  51: { description: 'light intensity drizzle',      icon: '09' },
  53: { description: 'drizzle',                      icon: '09' },
  55: { description: 'heavy intensity drizzle',      icon: '09' },
  61: { description: 'light rain',                   icon: '10' },
  63: { description: 'moderate rain',                icon: '10' },
  65: { description: 'heavy intensity rain',         icon: '10' },
  71: { description: 'light snow',                   icon: '13' },
  73: { description: 'Snow',                         icon: '13' },
  75: { description: 'Heavy snow',                   icon: '13' },
  77: { description: 'snow',                         icon: '13' },
  80: { description: 'shower rain',                  icon: '09' },
  81: { description: 'shower rain',                  icon: '09' },
  82: { description: 'ragged shower rain',           icon: '09' },
  85: { description: 'light snow',                   icon: '13' },
  86: { description: 'Heavy snow',                   icon: '13' },
  95: { description: 'thunderstorm',                 icon: '11' },
  96: { description: 'thunderstorm with light rain', icon: '11' },
  99: { description: 'thunderstorm with heavy rain', icon: '11' },
};

function getWeatherInfo(code, isDay = true) {
  const info = WMO_CODES[code] || { description: 'clear sky', icon: '01' };
  const suffix = isDay ? 'd' : 'n';
  return {
    description: info.description,
    icon: `${info.icon}${suffix}`,
  };
}

export async function fetchWeatherData(lat, lon) {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,apparent_temperature,relativehumidity_2m,` +
      `windspeed_10m,cloudcover,weathercode,is_day` +
      `&hourly=temperature_2m,apparent_temperature,relativehumidity_2m,` +
      `windspeed_10m,cloudcover,weathercode,is_day` +
      `&timezone=auto&forecast_days=6`;

    const response = await fetch(url);
    const data = await response.json();

    // --- Current weather (OpenWeatherMap-compatible shape) ---
    const curCode = data.current.weathercode;
    const curIsDay = data.current.is_day === 1;
    const curInfo = getWeatherInfo(curCode, curIsDay);

    const currentWeather = {
      main: {
        temp:       data.current.temperature_2m,
        feels_like: data.current.apparent_temperature,
        humidity:   data.current.relativehumidity_2m,
      },
      wind:    { speed: data.current.windspeed_10m },
      clouds:  { all:   data.current.cloudcover },
      weather: [{ description: curInfo.description, icon: curInfo.icon }],
    };

    // --- Hourly list sampled every 3 h (OpenWeatherMap forecast shape) ---
    const forecastList = data.hourly.time
      .filter((_, i) => i % 3 === 0)
      .map((timeStr, i) => {
        const realIdx = i * 3;
        const code    = data.hourly.weathercode[realIdx];
        const isDayH  = data.hourly.is_day[realIdx] === 1;
        const wInfo   = getWeatherInfo(code, isDayH);
        const date    = new Date(timeStr);
        const dt      = Math.floor(date.getTime() / 1000);
        // "2025-06-20T12:00" → "2025-06-20 12:00:00"
        const dt_txt  = timeStr.replace('T', ' ') + ':00';

        return {
          dt,
          dt_txt,
          main: {
            temp:       data.hourly.temperature_2m[realIdx],
            feels_like: data.hourly.apparent_temperature[realIdx],
            humidity:   data.hourly.relativehumidity_2m[realIdx],
          },
          wind:    { speed: data.hourly.windspeed_10m[realIdx] },
          clouds:  { all:   data.hourly.cloudcover[realIdx] },
          weather: [{ description: wInfo.description, icon: wInfo.icon }],
        };
      });

    return [currentWeather, { list: forecastList }];
  } catch (error) {
    console.log(error);
  }
}

export async function fetchCities(input) {
  try {
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(input)}&count=10&language=en&format=json`
    );
    const data = await response.json();

    return {
      data: (data.results || []).map((city) => ({
        latitude:    city.latitude,
        longitude:   city.longitude,
        name:        city.name,
        countryCode: city.country_code,
      })),
    };
  } catch (error) {
    console.log(error);
    return { data: [] };
  }
}
