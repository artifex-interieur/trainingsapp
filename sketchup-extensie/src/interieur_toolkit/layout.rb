# Pure rekenregels zonder SketchUp-afhankelijkheid, zodat ze los te testen zijn.
# Alle maten in millimeters.
module InterieurToolkit
  module Layout
    module_function

    # Posities in een rechthoek (u = lengte, v = breedte).
    # mode 'afstand': a = hart-op-hartafstand langs u, b = langs v; het raster wordt gecentreerd.
    # mode 'aantal':  a = aantal langs u, b = aantal langs v; gelijk verdeeld (halve afstand aan de randen).
    # margin: minimale afstand tot de rand (alleen bij 'afstand').
    def grid_positions(umin, umax, vmin, vmax, mode, a, b, margin = 0)
      us = axis_positions(umin, umax, mode, a, margin)
      vs = axis_positions(vmin, vmax, mode, b, margin)
      us.product(vs)
    end

    def axis_positions(min, max, mode, value, margin)
      len = max - min
      return [] if len <= 0
      if mode == 'aantal'
        n = [value.to_i, 1].max
        step = len / n.to_f
        Array.new(n) { |i| min + (i + 0.5) * step }
      else
        spacing = value.to_f
        raise ArgumentError, 'Afstand moet groter zijn dan 0 mm' if spacing <= 0
        usable = len - 2 * margin
        return [min + len / 2.0] if usable < spacing
        n = (usable / spacing).floor + 1
        start = min + (len - (n - 1) * spacing) / 2.0
        Array.new(n) { |i| start + i * spacing }
      end
    end

    # n punten langs een lijn van lengte len, met eindafstand end_margin.
    # Geeft fracties (0..1) terug.
    def line_fractions(len, n, end_margin)
      n = [n.to_i, 1].max
      return [0.5] if n == 1 || len <= 0
      inner = len - 2 * end_margin
      inner = 0 if inner < 0
      Array.new(n) { |i| (end_margin + inner * i / (n - 1).to_f) / len }
    end

    # Benadering van de kleur van een lichtbron (Tanner Helland), geeft [r, g, b] 0..255.
    def kelvin_to_rgb(kelvin)
      t = kelvin.to_f.clamp(1000, 40_000) / 100.0
      r = t <= 66 ? 255 : 329.698727446 * ((t - 60)**-0.1332047592)
      g = if t <= 66
            99.4708025861 * Math.log(t) - 161.1195681661
          else
            288.1221695283 * ((t - 60)**-0.0755148492)
          end
      b = if t >= 66 then 255
          elsif t <= 19 then 0
          else 138.5177312231 * Math.log(t - 10) - 305.0447927307
          end
      [r, g, b].map { |c| c.round.clamp(0, 255) }
    end

    # Zomertijd in Nederland/België (laatste zondag maart t/m laatste zondag oktober).
    def summer_time?(year, month, day)
      return false if month < 3 || month > 10
      return true if month > 3 && month < 10
      last_sunday = last_sunday_of(year, month)
      month == 3 ? day >= last_sunday : day < last_sunday
    end

    def last_sunday_of(year, month)
      d = 31
      d -= 1 while d > 28 && !valid_day?(year, month, d)
      d -= 1 until Time.utc(year, month, d).sunday?
      d
    end

    def valid_day?(year, month, day)
      Time.utc(year, month, day).month == month
    rescue ArgumentError
      false
    end

    # ---------------------------------------------------------------
    # Kast: onderdelen als blokken {name, role, x, y, z, w, d, h}.
    # Oorsprong linksvoor-onder; x = breedte, y = diepte (0 = voorkant fronten), z = hoogte.
    # ---------------------------------------------------------------
    CABINET_DEFAULTS = {
      'type' => 'kast', 'width' => 1200, 'height' => 720, 'depth' => 600,
      'thickness' => 18, 'plinth' => 100, 'plinth_recess' => 50, 'sections' => 2,
      'front' => 'deuren', 'drawers' => 3, 'shelves' => 1, 'gap' => 3,
      'handle' => 'staaf', 'back' => 8
    }.freeze

    NUMERIC_KEYS = %w[width height depth thickness plinth plinth_recess sections drawers shelves gap back].freeze

    # Getallen uit het paneel kunnen als tekst binnenkomen; zet ze om.
    def normalize_cabinet(params)
      p = CABINET_DEFAULTS.merge(params || {})
      NUMERIC_KEYS.each do |k|
        v = p[k].to_s.tr(',', '.')
        p[k] = %w[sections drawers shelves].include?(k) ? v.to_i : v.to_f
      end
      p
    end

    def cabinet_parts(params)
      p = normalize_cabinet(params)
      return shelf_parts(p) if p['type'] == 'wandplank'

      w = p['width'].to_f; h = p['height'].to_f; d = p['depth'].to_f
      t = p['thickness'].to_f; pl = p['plinth'].to_f; gap = p['gap'].to_f
      n = [p['sections'].to_i, 1].max
      front = p['front'].to_s
      ft = front == 'open' ? 0.0 : t # dikte fronten
      bk = p['back'].to_f
      validate_cabinet!(w, h, d, t, pl, n, ft, bk)

      parts = []
      z0 = pl
      body_y = ft
      body_d = d - ft
      parts << box('Zijwand links',  :body, 0, body_y, z0, t, body_d, h - z0)
      parts << box('Zijwand rechts', :body, w - t, body_y, z0, t, body_d, h - z0)
      parts << box('Bodem', :body, t, body_y, z0, w - 2 * t, body_d, t)
      parts << box('Blad', :body, t, body_y, h - t, w - 2 * t, body_d, t)
      parts << box('Achterwand', :back, t, d - bk, z0 + t, w - 2 * t, bk, h - z0 - 2 * t) if bk > 0

      inner_w = w - 2 * t
      sec_w = (inner_w - (n - 1) * t) / n
      inner_h = h - z0 - 2 * t
      (1...n).each do |i|
        x = t + i * sec_w + (i - 1) * t
        parts << box("Tussenwand #{i}", :body, x, body_y, z0 + t, t, body_d - bk, inner_h)
      end

      shelves = front == 'laden' ? 0 : [p['shelves'].to_i, 0].max
      if shelves > 0
        gap_h = (inner_h - shelves * t) / (shelves + 1)
        n.times do |s|
          x = t + s * (sec_w + t)
          shelves.times do |k|
            z = z0 + t + (k + 1) * gap_h + k * t
            parts << box("Legplank #{s + 1}.#{k + 1}", :body, x, body_y + 20, z, sec_w, body_d - bk - 20, t)
          end
        end
      end

      if pl > 0
        recess = p['plinth_recess'].to_f
        parts << box('Plint', :plinth, 0, body_y + recess, 0, w, t, pl)
      end

      parts.concat(front_parts(p, w, h, pl, n, ft, gap)) unless front == 'open'
      parts
    end

    def front_parts(p, w, h, pl, n, ft, gap)
      parts = []
      col_w = w / n
      fh = h - pl
      handle = p['handle'].to_s
      n.times do |i|
        x = i * col_w + gap / 2
        fw = col_w - gap
        if p['front'] == 'laden'
          k = [p['drawers'].to_i, 1].max
          dh = fh / k
          k.times do |j|
            z = pl + j * dh + gap / 2
            parts << box("Lade #{i + 1}.#{k - j}", :front, x, 0, z, fw, ft, dh - gap)
            parts << handle_part(handle, :horizontal, x, z, fw, dh - gap) unless handle == 'geen'
          end
        else
          z = pl + gap / 2
          parts << box("Deur #{i + 1}", :front, x, 0, z, fw, ft, fh - gap)
          # deuren in paren: greep bij de middenstijl van elk paar
          side = i.odd? ? :left : :right
          parts << handle_part(handle, :vertical, x, z, fw, fh - gap, side) unless handle == 'geen'
        end
      end
      parts.compact
    end

    def handle_part(style, orientation, x, z, fw, fh, side = :right)
      depth = 25.0
      if style == 'knop'
        s = 22.0
        cx = orientation == :horizontal ? x + fw / 2 : (side == :right ? x + fw - 45 : x + 45)
        cz = z + fh / 2
        return box('Knop', :handle, cx - s / 2, -depth, cz - s / 2, s, depth, s)
      end
      len = [160.0, (orientation == :horizontal ? fw : fh) - 60].min
      return nil if len <= 20
      th = 12.0
      if orientation == :horizontal
        box('Greep', :handle, x + (fw - len) / 2, -depth, z + fh / 2 - th / 2, len, depth, th)
      else
        gx = side == :right ? x + fw - 40 - th : x + 40
        box('Greep', :handle, gx, -depth, z + (fh - len) / 2, th, depth, len)
      end
    end

    def shelf_parts(p)
      w = p['width'].to_f; d = p['depth'].to_f; t = p['thickness'].to_f
      raise ArgumentError, 'Breedte, diepte en dikte moeten groter zijn dan 0' if [w, d, t].any? { |v| v <= 0 }
      [box('Wandplank', :body, 0, 0, 0, w, d, t)]
    end

    def validate_cabinet!(w, h, d, t, pl, n, ft, bk)
      raise ArgumentError, 'Breedte, hoogte, diepte en plaatdikte moeten groter zijn dan 0' if [w, h, d, t].any? { |v| v <= 0 }
      raise ArgumentError, 'De kast is niet hoog genoeg voor plint en twee platen' if h - pl <= 2 * t + 10
      raise ArgumentError, 'De kast is te ondiep voor fronten en achterwand' if d - ft - bk <= 20
      raise ArgumentError, "Te veel vakken voor #{w.round} mm breedte" if (w - 2 * t - (n - 1) * t) / n < 50
    end

    def box(name, role, x, y, z, w, d, h)
      { 'name' => name, 'role' => role.to_s, 'x' => x, 'y' => y, 'z' => z, 'w' => w, 'd' => d, 'h' => h }
    end

    def cabinet_name(p)
      p = normalize_cabinet(p)
      dims = "#{p['width'].round}×#{p['height'].round}×#{p['depth'].round}"
      return "Wandplank #{p['width'].round}×#{p['depth'].round}×#{p['thickness'].round}" if p['type'] == 'wandplank'
      front = case p['front']
              when 'laden' then "#{p['sections']}×#{p['drawers']} laden"
              when 'open' then 'open'
              else "#{p['sections']} #{p['sections'].to_i == 1 ? 'deur' : 'deuren'}"
              end
      "Kast #{dims} – #{front}"
    end
  end
end
