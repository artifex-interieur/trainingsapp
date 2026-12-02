module InterieurToolkit
  # Zonnestand via de schaduwinstellingen van SketchUp. Enscape neemt die over voor de zon.
  # SketchUp rekent zonder zomertijd; we corrigeren dat zodat je gewoon de kloktijd invult.
  module Sun
    CITIES = {
      'Amsterdam' => [52.37, 4.90, 'Nederland'], 'Rotterdam' => [51.92, 4.48, 'Nederland'],
      'Den Haag' => [52.08, 4.30, 'Nederland'], 'Utrecht' => [52.09, 5.12, 'Nederland'],
      'Eindhoven' => [51.44, 5.47, 'Nederland'], 'Groningen' => [53.22, 6.57, 'Nederland'],
      'Zwolle' => [52.51, 6.09, 'Nederland'], 'Arnhem' => [51.98, 5.91, 'Nederland'],
      'Maastricht' => [50.85, 5.69, 'Nederland'], 'Breda' => [51.59, 4.78, 'Nederland'],
      'Antwerpen' => [51.22, 4.40, 'België'], 'Gent' => [51.05, 3.72, 'België'], 'Brussel' => [50.85, 4.35, 'België']
    }.freeze

    DEFAULT_PRESETS = [
      { 'name' => 'Ochtend', 'month' => 6, 'day' => 21, 'hour' => 9, 'minute' => 0 },
      { 'name' => 'Middag', 'month' => 6, 'day' => 21, 'hour' => 13, 'minute' => 30 },
      { 'name' => 'Gouden uur', 'month' => 6, 'day' => 21, 'hour' => 20, 'minute' => 45 },
      { 'name' => 'Herfstmiddag', 'month' => 10, 'day' => 15, 'hour' => 14, 'minute' => 0 },
      { 'name' => 'Wintermiddag', 'month' => 12, 'day' => 21, 'hour' => 12, 'minute' => 30 },
      { 'name' => 'Avond', 'month' => 12, 'day' => 21, 'hour' => 18, 'minute' => 30 }
    ].freeze

    class << self
      include Util

      def si
        model.shadow_info
      end

      def presets
        load_json('sun_presets', nil) || DEFAULT_PRESETS.map(&:dup)
      end

      def state
        t = si['ShadowTime'].utc
        hour = t.hour
        dst = Layout.summer_time?(t.year, t.month, t.day)
        hour += 1 if dst
        {
          'month' => t.month, 'day' => t.day, 'hour' => hour % 24, 'minute' => t.min,
          'summer_time' => dst,
          'city' => si['City'], 'latitude' => si['Latitude'], 'longitude' => si['Longitude'],
          'north' => si['NorthAngle'], 'shadows' => si['DisplayShadows'],
          'cities' => CITIES.keys, 'presets' => presets
        }
      end

      def set_time(data)
        year = Time.now.year
        month = data['month'].to_i.clamp(1, 12)
        day = data['day'].to_i.clamp(1, 31)
        day -= 1 until Layout.valid_day?(year, month, day)
        hour = data['hour'].to_i.clamp(0, 23)
        minute = data['minute'].to_i.clamp(0, 59)
        t = Time.gm(year, month, day, hour, minute)
        t -= 3600 if Layout.summer_time?(year, month, day)
        operation('Zonnestand') { si['ShadowTime'] = t }
        state
      end

      def apply_preset(data)
        p = presets.find { |x| x['name'] == data['name'] }
        raise UserError, 'Deze zon-preset bestaat niet meer.' unless p
        set_time(p)
      end

      def save_preset(data)
        name = data['name'].to_s.strip
        raise UserError, 'Geef de zon-preset een naam.' if name.empty?
        s = state
        entry = { 'name' => name, 'month' => s['month'], 'day' => s['day'], 'hour' => s['hour'], 'minute' => s['minute'] }
        operation('Zon-preset opslaan') do
          save_json('sun_presets', presets.reject { |x| x['name'] == name } + [entry])
        end
        state
      end

      def delete_preset(data)
        operation('Zon-preset verwijderen') do
          save_json('sun_presets', presets.reject { |x| x['name'] == data['name'] })
        end
        state
      end

      def set_location(data)
        city = CITIES[data['city']]
        raise UserError, 'Onbekende plaats.' unless city
        operation('Locatie instellen') do
          si['City'] = data['city']
          si['Country'] = city[2]
          si['Latitude'] = city[0]
          si['Longitude'] = city[1]
          si['TZOffset'] = 1.0
        end
        state
      end

      def set_north(data)
        operation('Noordrichting') { si['NorthAngle'] = data['angle'].to_f % 360 }
        state
      end

      def set_shadows(data)
        operation('Schaduwen tonen') { si['DisplayShadows'] = data['on'] ? true : false }
        state
      end
    end

    Dialog.on('sun.state') { |_d| Sun.state }
    Dialog.on('sun.time') { |d| Sun.set_time(d) }
    Dialog.on('sun.preset.apply') { |d| Sun.apply_preset(d) }
    Dialog.on('sun.preset.save') { |d| Sun.save_preset(d) }
    Dialog.on('sun.preset.delete') { |d| Sun.delete_preset(d) }
    Dialog.on('sun.location') { |d| Sun.set_location(d) }
    Dialog.on('sun.north') { |d| Sun.set_north(d) }
    Dialog.on('sun.shadows') { |d| Sun.set_shadows(d) }
  end
end
