module InterieurToolkit
  # Parametrische kasten en wandplanken, plus plinten langs wanden.
  # Een kast is een component; de maten staan erop opgeslagen zodat je hem later kunt aanpassen.
  module Cabinets
    class << self
      include Util

      def selected_cabinet
        selection.grep(Sketchup::ComponentInstance).find { |i| i.definition.get_attribute(DICT, 'cabinet') }
      end

      def state
        inst = selected_cabinet
        params = inst ? JSON.parse(inst.definition.get_attribute(DICT, 'cabinet')) : nil
        {
          'defaults' => Layout::CABINET_DEFAULTS,
          'selected' => params,
          'selected_count' => inst ? inst.definition.instances.size : 0,
          'materials' => material_names
        }
      end

      def build_definition(params)
        p = Layout.normalize_cabinet(params)
        parts = Layout.cabinet_parts(p)
        defn = model.definitions.add(Layout.cabinet_name(p))
        mats = {
          'body' => find_material(p['mat_body']), 'back' => find_material(p['mat_body']),
          'front' => find_material(p['mat_front']) || find_material(p['mat_body']),
          'plinth' => find_material(p['mat_plinth']), 'handle' => find_material(p['mat_handle'])
        }
        parts.each do |part|
          g = add_box(defn.entities, part)
          g.name = part['name']
          g.material = mats[part['role']] if mats[part['role']]
        end
        defn.set_attribute(DICT, 'cabinet', JSON.generate(p))
        defn.description = Layout.cabinet_name(p)
        defn
      end

      def add_box(ents, part)
        g = ents.add_group
        x, y, z = mm(part['x']), mm(part['y']), mm(part['z'])
        w, d, h = mm(part['w']), mm(part['d']), mm(part['h'])
        f = g.entities.add_face([x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z])
        f.reverse! if f.normal.z < 0
        f.pushpull(h)
        g
      end

      # Nieuwe kast: daarna klik je hem op zijn plek (oorsprong = linksvoor-onder).
      def create(data)
        defn = nil
        operation('Kast maken') { defn = build_definition(data['params'] || {}) }
        model.place_component(defn)
        { 'name' => defn.name }
      end

      # Geselecteerde kast bijwerken; 'all' = ook alle kopieën van dezelfde kast.
      def update(data)
        inst = selected_cabinet
        raise UserError, 'Selecteer eerst een kast die met de toolkit is gemaakt.' unless inst
        old = inst.definition
        operation('Kast aanpassen') do
          defn = build_definition(data['params'] || {})
          targets = data['all'] ? old.instances.to_a : [inst]
          targets.each { |i| i.definition = defn }
        end
        state
      end

      # Plinten onderaan geselecteerde wandvlakken.
      def skirting(data)
        faces = selection.grep(Sketchup::Face).reject { |f| f.normal.z.abs > 0.2 }
        raise UserError, 'Selecteer een of meer (verticale) wandvlakken.' if faces.empty?
        h = mm(data['height'] || 70)
        t = mm(data['thickness'] || 12)
        mat = find_material(data['material'])
        flip = data['flip'] ? true : false
        count = 0
        operation('Plinten maken') do
          ents = model.active_entities
          group = ents.add_group
          group.name = 'Plinten'
          faces.each do |face|
            n = face.normal.clone
            n.reverse! if flip
            n.z = 0
            n.normalize!
            minz = face.vertices.map { |v| v.position.z }.min
            face.edges.each do |e|
              a = e.start.position
              b = e.end.position
              next unless (a.z - minz).abs < 0.01 && (b.z - minz).abs < 0.01
              off = n.to_a.map { |c| c * t }
              pts = [a, b, b.offset(Geom::Vector3d.new(off)), a.offset(Geom::Vector3d.new(off))]
              g = group.entities.add_group
              f = g.entities.add_face(pts)
              f.reverse! if f.normal.z < 0
              f.pushpull(h)
              g.material = mat if mat
              count += 1
            end
          end
          group.erase! if count.zero?
        end
        raise UserError, 'Geen onderrand gevonden. Selecteer wandvlakken die tot de vloer lopen.' if count.zero?
        { 'created' => count }
      end
    end

    Dialog.on('cabinets.state') { |_d| Cabinets.state }
    Dialog.on('cabinets.preview') { |d| Layout.cabinet_parts(d['params'] || {}) }
    Dialog.on('cabinets.create') { |d| Cabinets.create(d) }
    Dialog.on('cabinets.update') { |d| Cabinets.update(d) }
    Dialog.on('cabinets.skirting') { |d| Cabinets.skirting(d) }
  end
end
