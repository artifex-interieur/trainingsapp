module InterieurToolkit
  # Lamptypes, plaatsen (klikken, raster, lijn), groepen/circuits en lichtscènes.
  #
  # Een lamptype is een component met (optioneel) een armatuur en een Enscape-licht erin.
  # Enscape-lichtinstellingen horen bij de component: pas je één lamp aan in Enscape,
  # dan veranderen alle lampen van dat type mee. Dat maakt aanpassen snel.
  #
  # Afspraak binnen een lamptype: oorsprong = montagepunt op plafond/wand,
  # lokale +Z wijst de ruimte in (de lichtrichting).
  module Lights
    CIRCUIT_PREFIX = 'Licht – '.freeze
    KINDS = %w[inbouwspot opbouwspot hanglamp wandlamp ledstrip alleen_licht].freeze
    FINISHES = { 'wit' => '#F2F1EE', 'zwart' => '#1C1C1C', 'messing' => '#B08A4A', 'brons' => '#6B5440' }.freeze

    class << self
      include Util

      def types
        model.definitions.select { |d| d.get_attribute(DICT, 'lamptype') }
      end

      def find_type(id)
        d = types.find { |t| t.persistent_id.to_s == id.to_s }
        raise UserError, 'Dit lamptype bestaat niet meer in het model.' unless d
        d
      end

      def type_info(d)
        {
          'id' => d.persistent_id.to_s,
          'name' => d.get_attribute(DICT, 'lt_name') || d.name,
          'kind' => d.get_attribute(DICT, 'lt_kind'),
          'kelvin' => d.get_attribute(DICT, 'lt_kelvin'),
          'lumen' => d.get_attribute(DICT, 'lt_lumen'),
          'beam' => d.get_attribute(DICT, 'lt_beam'),
          'note' => d.get_attribute(DICT, 'lt_note'),
          'has_light' => d.get_attribute(DICT, 'lt_has_light') ? true : false,
          'count' => d.instances.size
        }
      end

      def state
        sel = selection.grep(Sketchup::ComponentInstance).select { |i| i.definition.get_attribute(DICT, 'lamptype') }
        {
          'types' => types.map { |d| type_info(d) }.sort_by { |t| t['name'].downcase },
          'circuits' => circuits,
          'presets' => Presets.list('light_presets'),
          'selected_lamps' => sel.size,
          'selected_light_candidate' => light_candidate ? light_candidate_info : nil,
          'last_type' => @last_type
        }
      end

      # --- Lamptype maken -------------------------------------------------

      # Een geselecteerde component die een Enscape-licht lijkt te zijn.
      def light_candidate
        e = selection.find { |x| x.is_a?(Sketchup::ComponentInstance) || x.is_a?(Sketchup::Group) }
        return nil unless e
        return nil if e.definition.get_attribute(DICT, 'lamptype')
        e
      end

      def enscape_like?(entity)
        dicts = [entity.attribute_dictionaries, entity.definition.attribute_dictionaries].compact.flat_map(&:to_a)
        dicts.any? { |d| d.name =~ /enscape/i }
      end

      def light_candidate_info
        e = light_candidate
        { 'name' => e.definition.name, 'enscape' => enscape_like?(e) }
      end

      def create_type(data)
        name = data['name'].to_s.strip
        raise UserError, 'Geef het lamptype een naam.' if name.empty?
        kind = KINDS.include?(data['kind']) ? data['kind'] : 'inbouwspot'
        kelvin = (data['kelvin'] || 2700).to_i
        use_light = data['use_selection'] && light_candidate
        if kind == 'alleen_licht' && !use_light
          raise UserError, 'Selecteer eerst een Enscape-licht om een type zonder armatuur te maken.'
        end

        operation('Lamptype maken') do
          defn = model.definitions.add("LT · #{name}")
          ents = defn.entities
          lens_z = build_fixture(ents, kind, data, kelvin)
          if use_light
            src = light_candidate
            rot = src.transformation.to_a
            rot[12] = rot[13] = rot[14] = 0.0
            # Licht is (volgens de werkwijze) naar beneden gericht gemaakt; draai zodat het langs lokale +Z schijnt.
            flip = data['light_points_down'] == false ? Geom::Transformation.new : Geom::Transformation.rotation(ORIGIN, X_AXIS, 180.degrees)
            offset = Geom::Transformation.translation([0, 0, lens_z + mm(data['light_offset'] || 15)])
            inner = ents.add_instance(src.definition, offset * flip * Geom::Transformation.new(rot))
            inner.name = 'Enscape-licht'
            src.erase! if data['remove_original']
          end
          defn.set_attribute(DICT, 'lamptype', true)
          defn.set_attribute(DICT, 'lt_name', name)
          defn.set_attribute(DICT, 'lt_kind', kind)
          defn.set_attribute(DICT, 'lt_kelvin', kelvin)
          defn.set_attribute(DICT, 'lt_lumen', data['lumen'].to_i) if data['lumen'].to_i > 0
          defn.set_attribute(DICT, 'lt_beam', data['beam'].to_i) if data['beam'].to_i > 0
          defn.set_attribute(DICT, 'lt_note', data['note'].to_s) unless data['note'].to_s.empty?
          defn.set_attribute(DICT, 'lt_has_light', use_light ? true : false)
          defn.set_attribute(DICT, 'lt_params', JSON.generate(data))
          defn.description = "#{kind}, #{kelvin} K#{data['lumen'].to_i > 0 ? ", #{data['lumen']} lm" : ''}"
          @last_type = defn.persistent_id.to_s
          type_info(defn)
        end
      end

      # Tekent het armatuur; geeft de Z-hoogte (inch) van de lens terug.
      def build_fixture(ents, kind, data, kelvin)
        finish = FINISHES.key?(data['finish']) ? data['finish'] : 'wit'
        body_mat = material("IT Armatuur #{finish}", FINISHES[finish])
        lens_mat = lens_material(kelvin)
        dia = mm((data['diameter'] || 85).to_f)
        r = dia / 2
        square = data['shape'] == 'vierkant'
        case kind
        when 'inbouwspot'
          body = solid(ents, square, r, mm(3), 0)
          body.material = body_mat
          lens = disk(ents, square, r - mm(7), mm(4))
          lens.material = lens_mat
          mm(4)
        when 'opbouwspot'
          h = mm((data['height'] || 90).to_f)
          body = solid(ents, square, r, h, 0)
          body.material = body_mat
          lens = disk(ents, square, r - mm(6), h + mm(1))
          lens.material = lens_mat
          h + mm(1)
        when 'hanglamp'
          drop = mm((data['drop'] || 800).to_f)
          canopy = solid(ents, false, mm(55), mm(18), 0)
          canopy.material = body_mat
          cord = solid(ents, false, mm(2.5), drop - mm(18), mm(18))
          cord.material = material('IT Snoer', '#202020')
          shade_h = mm((data['height'] || 220).to_f)
          shade = frustum(ents, mm(20), r, shade_h, drop)
          shade.material = body_mat
          lens = disk(ents, false, r - mm(4), drop + shade_h - mm(25))
          lens.material = lens_mat
          drop + shade_h - mm(25)
        when 'wandlamp'
          body = solid(ents, square, r, mm(110), 0)
          body.material = body_mat
          lens = disk(ents, square, r - mm(5), mm(111))
          lens.material = lens_mat
          mm(111)
        when 'ledstrip'
          len = mm((data['length'] || 1000).to_f)
          body = ents.add_group
          f = body.entities.add_face([0, -mm(10), 0], [len, -mm(10), 0], [len, mm(10), 0], [0, mm(10), 0])
          f.reverse! if f.normal.z < 0
          f.pushpull(mm(8))
          body.material = body_mat
          lg = ents.add_group
          lf = lg.entities.add_face([mm(5), -mm(7), mm(9)], [len - mm(5), -mm(7), mm(9)], [len - mm(5), mm(7), mm(9)], [mm(5), mm(7), mm(9)])
          lf.reverse! if lf.normal.z < 0
          lg.material = lens_mat
          mm(9)
        else
          0
        end
      end

      # Materiaal voor de lens. Zet in Enscape één keer 'Zelfverlichting' op dit materiaal:
      # alle lampen met dezelfde kleurtemperatuur gloeien dan mee.
      def lens_material(kelvin)
        rgb = Layout.kelvin_to_rgb(kelvin)
        name = "IT Lichtbron #{kelvin}K"
        mat = model.materials[name]
        unless mat
          mat = model.materials.add(name)
          mat.color = Sketchup::Color.new(*rgb)
        end
        mat
      end

      def outline(square, r, z)
        if square
          [[-r, -r, z], [r, -r, z], [r, r, z], [-r, r, z]].map { |p| Geom::Point3d.new(p) }
        else
          seg = 36
          Array.new(seg) { |i| a = 2 * Math::PI * i / seg; Geom::Point3d.new(r * Math.cos(a), r * Math.sin(a), z) }
        end
      end

      def disk(ents, square, r, z)
        g = ents.add_group
        f = g.entities.add_face(outline(square, r, z))
        f.reverse! if f.normal.z < 0
        g
      end

      def solid(ents, square, r, h, z)
        g = ents.add_group
        f = g.entities.add_face(outline(square, r, z))
        f.reverse! if f.normal.z < 0
        f.pushpull(h)
        g
      end

      # Afgeknotte kegel (kap) van z tot z+h, straal r1 boven en r2 onder; open aan de onderkant.
      def frustum(ents, r1, r2, h, z)
        g = ents.add_group
        top = outline(false, r1, z)
        bottom = outline(false, r2, z + h)
        top.each_index do |i|
          j = (i + 1) % top.size
          g.entities.add_face(top[i], top[j], bottom[j], bottom[i])
        end
        g.entities.add_face(top)
        g
      end

      def update_type(data)
        d = find_type(data['id'])
        operation('Lamptype aanpassen') do
          name = data['name'].to_s.strip
          unless name.empty?
            d.set_attribute(DICT, 'lt_name', name)
            d.name = "LT · #{name}"
          end
          %w[lumen beam kelvin].each { |k| d.set_attribute(DICT, "lt_#{k}", data[k].to_i) if data.key?(k) }
          d.set_attribute(DICT, 'lt_note', data['note'].to_s) if data.key?('note')
          type_info(d)
        end
      end

      def duplicate_type(data)
        d = find_type(data['id'])
        operation('Lamptype dupliceren') do
          copy = model.definitions.add("#{d.name} kopie")
          d.entities.each do |e|
            next unless e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)
            inst = copy.entities.add_instance(e.definition, e.transformation)
            inst.material = e.material
            inst.name = e.name
          end
          d.attribute_dictionary(DICT).each_pair { |k, v| copy.set_attribute(DICT, k, v) }
          copy.set_attribute(DICT, 'lt_name', "#{d.get_attribute(DICT, 'lt_name')} kopie")
          # Het Enscape-licht krijgt een eigen definitie, zodat de kopie los instelbaar is.
          copy.entities.grep(Sketchup::ComponentInstance).each do |inst|
            inst.make_unique if inst.name == 'Enscape-licht'
          end
          type_info(copy)
        end
      end

      # --- Plaatsen --------------------------------------------------------

      def placement_transform(point, normal, rotation_deg = 0)
        t = Geom::Transformation.new(point, normal)
        return t if rotation_deg.to_f.zero?
        t * Geom::Transformation.rotation(ORIGIN, Z_AXIS, rotation_deg.to_f.degrees)
      end

      def add_lamp(defn, point, normal, data = {})
        p = point.offset(normal, mm(data['surface_offset'] || 0))
        inst = model.entities.add_instance(defn, placement_transform(p, normal, data['rotation']))
        circuit = data['circuit'].to_s.strip
        inst.layer = circuit_layer(circuit) unless circuit.empty?
        inst
      end

      def start_tool(data)
        defn = find_type(data['id'])
        @last_type = defn.persistent_id.to_s
        @last_tool_data = data
        Sketchup.active_model.select_tool(LightTool.new(defn, data))
        { 'ok' => true }
      end

      def start_tool_last
        if @last_type
          start_tool((@last_tool_data || {}).merge('id' => @last_type))
        else
          Dialog.show('licht')
          UI.messagebox('Kies eerst een lamptype in het paneel (tab Licht).')
        end
      rescue UserError => e
        UI.messagebox(e.message)
      end

      # Richting naar de kijker: een plafond van onderaf gezien geeft licht naar beneden.
      def toward_camera(normal)
        dir = model.active_view.camera.direction
        normal.dot(dir) > 0 ? normal.reverse : normal
      end

      def resolve_normal(normal, mode)
        n = normal.clone.normalize
        case mode
        when 'omgekeerd' then n.reverse
        when 'vlak' then n
        when 'omlaag' then Geom::Vector3d.new(0, 0, -1)
        else toward_camera(n)
        end
      end

      def place_grid(data)
        defn = find_type(data['id'])
        face = selection.grep(Sketchup::Face).first
        raise UserError, 'Selecteer een plafondvlak (of ander vlak) om een raster op te zetten.' unless face
        tr = edit_transform
        normal_local = face.normal
        verts = face.outer_loop.vertices.map(&:position)
        xaxis = longest_edge_dir(face) || normal_local.axes[0]
        yaxis = normal_local * xaxis
        origin = verts.first
        uv = verts.map { |p| v = origin.vector_to(p); [v.dot(xaxis), v.dot(yaxis)] }
        us = uv.map(&:first); vs = uv.map(&:last)
        conv = ->(x) { to_mm(x) }
        mode = data['mode'] == 'aantal' ? 'aantal' : 'afstand'
        a = mode == 'aantal' ? data['cols'] : data['spacing_u']
        b = mode == 'aantal' ? data['rows'] : (data['spacing_v'] || data['spacing_u'])
        positions = Layout.grid_positions(conv.(us.min), conv.(us.max), conv.(vs.min), conv.(vs.max),
                                          mode, a, b, (data['margin'] || 0).to_f)
        points = positions.map do |u, v|
          origin.offset(xaxis, mm(u)).offset(yaxis, mm(v))
        end
        inside = points.select do |pt|
          [Sketchup::Face::PointInside].include?(face.classify_point(pt))
        end
        raise UserError, 'Er past geen lamp binnen dit vlak met deze afstanden.' if inside.empty?
        world_normal = normal_local.transform(tr).normalize
        normal = resolve_normal(world_normal, data['direction'])
        rotation = data['rotation'].to_f
        operation("Lampen in raster (#{inside.size})") do
          inside.each do |pt|
            add_lamp(defn, pt.transform(tr), normal, data.merge('rotation' => rotation))
          end
        end
        { 'placed' => inside.size, 'skipped' => points.size - inside.size }
      end

      def longest_edge_dir(face)
        e = face.outer_loop.edges.max_by(&:length)
        e && e.line[1].normalize
      end

      def place_line(data)
        defn = find_type(data['id'])
        edges = selection.grep(Sketchup::Edge)
        raise UserError, 'Selecteer een of meer lijnen om lampen op te verdelen.' if edges.empty?
        tr = edit_transform
        normal = case data['direction']
                 when 'omhoog' then Geom::Vector3d.new(0, 0, 1)
                 else Geom::Vector3d.new(0, 0, -1)
                 end
        count = 0
        operation('Lampen op lijn') do
          edges.each do |edge|
            a = edge.start.position.transform(tr)
            b = edge.end.position.transform(tr)
            len = to_mm(a.distance(b))
            Layout.line_fractions(len, data['count'], (data['end_margin'] || 0).to_f).each do |f|
              pt = Geom.linear_combination(1 - f, a, f, b)
              rot = data['align'] ? edge_rotation(a, b, normal) : data['rotation']
              add_lamp(defn, pt, normal, data.merge('rotation' => rot))
              count += 1
            end
          end
        end
        { 'placed' => count }
      end

      # Draaihoek zodat lokale X langs de lijn loopt (voor ledstrips en rijen).
      def edge_rotation(a, b, normal)
        t = Geom::Transformation.new(ORIGIN, normal)
        local_x = X_AXIS.transform(t)
        dir = a.vector_to(b).normalize
        ang = local_x.angle_between(dir)
        cross = local_x * dir
        ang = -ang if cross.dot(normal) < 0
        ang.radians
      end

      # --- Beheren --------------------------------------------------------

      def selected_lamps
        selection.grep(Sketchup::ComponentInstance).select { |i| i.definition.get_attribute(DICT, 'lamptype') }
      end

      def select_type(data)
        d = find_type(data['id'])
        parent = active_parent
        found = d.instances.select { |i| i.parent == parent }
        selection.clear
        selection.add(found)
        { 'selected' => found.size, 'elsewhere' => d.instances.size - found.size }
      end

      def swap(data)
        d = find_type(data['id'])
        lamps = selected_lamps
        raise UserError, 'Selecteer eerst de lampen die je wilt wisselen.' if lamps.empty?
        operation('Lamptype wisselen') { lamps.each { |i| i.definition = d } }
        { 'swapped' => lamps.size }
      end

      # Hanglampen hoger/lager of spots verder van het vlak: verschuif langs de eigen lichtrichting.
      def nudge(data)
        lamps = selected_lamps
        raise UserError, 'Selecteer eerst lampen.' if lamps.empty?
        delta = mm(data['mm'].to_f)
        operation('Lampen verschuiven') do
          lamps.each do |i|
            dir = i.transformation.zaxis.normalize
            i.transform!(Geom::Transformation.translation(dir.to_a.map { |c| c * delta }))
          end
        end
        { 'moved' => lamps.size }
      end

      def erase_selected(_data)
        lamps = selected_lamps
        operation('Lampen verwijderen') { lamps.each(&:erase!) }
        { 'erased' => lamps.size }
      end

      # --- Circuits (tags) ------------------------------------------------

      def circuit_layer(name)
        full = name.start_with?(CIRCUIT_PREFIX) ? name : CIRCUIT_PREFIX + name
        model.layers[full] || model.layers.add(full)
      end

      def circuits
        counts = Hash.new(0)
        types.each { |d| d.instances.each { |i| counts[i.layer.name] += 1 } }
        model.layers.select { |l| l.name.start_with?(CIRCUIT_PREFIX) }.map do |l|
          { 'name' => l.name, 'label' => l.name.sub(CIRCUIT_PREFIX, ''), 'visible' => l.visible?, 'count' => counts[l.name] }
        end
      end

      def assign_circuit(data)
        name = data['name'].to_s.strip
        raise UserError, 'Geef de lichtgroep een naam, bijvoorbeeld "Spots woonkamer".' if name.empty?
        lamps = selected_lamps
        raise UserError, 'Selecteer eerst lampen.' if lamps.empty?
        operation('Lichtgroep toewijzen') do
          layer = circuit_layer(name)
          lamps.each { |i| i.layer = layer }
        end
        { 'assigned' => lamps.size }
      end

      def toggle_circuit(data)
        layer = model.layers[data['name'].to_s]
        raise UserError, 'Deze lichtgroep bestaat niet meer.' unless layer
        operation('Lichtgroep aan/uit') { set_visible(layer, data['visible']) }
        circuits
      end

      # Leest welke attribuutwoordenboeken op de selectie staan (alleen lezen).
      # Handig om te zien wat Enscape opslaat.
      def inspect_selection(_data)
        e = selection.first
        raise UserError, 'Selecteer één object.' unless e
        targets = [['Object', e]]
        targets << ['Definitie', e.definition] if e.respond_to?(:definition)
        if e.respond_to?(:definition)
          e.definition.entities.grep(Sketchup::ComponentInstance).each do |inner|
            targets << ["Binnenin: #{inner.definition.name}", inner]
            targets << ["Binnenin (definitie): #{inner.definition.name}", inner.definition]
          end
        end
        targets.map do |label, obj|
          dicts = (obj.attribute_dictionaries || []).map do |d|
            { 'name' => d.name, 'values' => d.each_pair.map { |k, v| [k.to_s, v.inspect[0, 160]] } }
          end
          { 'label' => label, 'dicts' => dicts }
        end
      end
    end

    Dialog.on('lights.state') { |_d| Lights.state }
    Dialog.on('lights.create') { |d| Lights.create_type(d) }
    Dialog.on('lights.update') { |d| Lights.update_type(d) }
    Dialog.on('lights.duplicate') { |d| Lights.duplicate_type(d) }
    Dialog.on('lights.tool') { |d| Lights.start_tool(d) }
    Dialog.on('lights.grid') { |d| Lights.place_grid(d) }
    Dialog.on('lights.line') { |d| Lights.place_line(d) }
    Dialog.on('lights.select') { |d| Lights.select_type(d) }
    Dialog.on('lights.swap') { |d| Lights.swap(d) }
    Dialog.on('lights.nudge') { |d| Lights.nudge(d) }
    Dialog.on('lights.erase') { |d| Lights.erase_selected(d) }
    Dialog.on('lights.assign') { |d| Lights.assign_circuit(d) }
    Dialog.on('lights.toggle') { |d| Lights.toggle_circuit(d) }
    Dialog.on('lights.inspect') { |d| Lights.inspect_selection(d) }
    Dialog.on('lights.preset.save') { |d| Presets.save('light_presets', d['name'], Lights::CIRCUIT_PREFIX) }
    Dialog.on('lights.preset.apply') { |d| Presets.apply('light_presets', d['name']) }
    Dialog.on('lights.preset.delete') { |d| Presets.delete('light_presets', d['name']) }
  end
end
