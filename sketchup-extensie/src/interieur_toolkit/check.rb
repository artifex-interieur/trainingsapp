module InterieurToolkit
  # Controle vóór het renderen in Enscape, plus opschonen.
  module Check
    MAX_TEXTURE_PX = 4096
    MAX_GROUP = 400

    class << self
      include Util

      def run(_data)
        @found = {}
        issues = []
        faces = []
        lamp_hidden = 0
        lamp_total = 0

        walk(model.entities) do |e, tr, path|
          if e.is_a?(Sketchup::Face)
            faces << [e, tr, path]
          elsif e.is_a?(Sketchup::ComponentInstance) && e.definition.get_attribute(DICT, 'lamptype')
            lamp_total += 1
            hidden = !e.layer.visible? || path.any? { |p| !p.layer.visible? || p.hidden? } || e.hidden?
            lamp_hidden += 1 if hidden
          end
        end

        # 1. Materiaal alleen op de achterkant
        back = faces.map(&:first).uniq.select { |f| f.material.nil? && f.back_material }
        store(issues, 'backside', 'fout', 'Materiaal alleen op de achterkant',
              'Deze vlakken staan andersom. In Enscape zie je dan het verkeerde materiaal of een vreemde glans. ' \
              '"Herstellen" draait ze om en houdt het materiaal zichtbaar.', back, true)

        # 2. Flikkerende vlakken (twee vlakken op exact dezelfde plek)
        fight = zfighting(faces)
        store(issues, 'zfight', 'let op', 'Mogelijk flikkerende vlakken',
              'Twee objecten hebben een vlak op precies dezelfde plek (bijv. een wandpaneel tegen de wand). ' \
              'Schuif één van beide 1 mm op.', fight, false)

        # 3. Grote texturen
        big = model.materials.select do |m|
          m.texture && [m.texture.image_width, m.texture.image_height].max > MAX_TEXTURE_PX
        end
        issues << {
          'id' => 'textures', 'level' => big.empty? ? 'ok' : 'let op', 'title' => 'Zeer grote texturen',
          'detail' => big.empty? ? "Geen texturen groter dan #{MAX_TEXTURE_PX} px." :
            big.map { |m| "#{m.name} (#{m.texture.image_width}×#{m.texture.image_height})" }.first(8).join(', ') +
            '. Verklein ze naar max. 4096 px: het model wordt sneller en Enscape laadt vlotter.',
          'count' => big.size, 'can_fix' => false, 'can_select' => false
        }

        # 4. Vlakken zonder materiaal
        bare = faces.select { |f, _t, path| f.material.nil? && f.back_material.nil? && path.none?(&:material) }.map(&:first).uniq
        store(issues, 'bare', 'info', 'Vlakken zonder materiaal',
              'Deze vlakken krijgen in Enscape het standaardmateriaal (wit/grijs).', bare, false)

        # 5. Verborgen lampen
        issues << {
          'id' => 'lamps', 'level' => lamp_hidden > 0 ? 'info' : 'ok', 'title' => 'Lampen',
          'detail' => "#{lamp_total} lampen van de toolkit, waarvan #{lamp_hidden} verborgen (tag uit of verborgen). " \
                      'Verborgen lampen geven in Enscape geen licht.',
          'count' => lamp_hidden, 'can_fix' => false, 'can_select' => false
        }

        {
          'issues' => issues,
          'stats' => {
            'faces' => faces.size, 'materials' => model.materials.size,
            'definitions' => model.definitions.count { |d| !d.image? }, 'scenes' => model.pages.size
          }
        }
      end

      def store(issues, id, level, title, detail, entities, can_fix)
        @found[id] = entities
        issues << {
          'id' => id, 'level' => entities.empty? ? 'ok' : level, 'title' => title,
          'detail' => entities.empty? ? 'Niets gevonden.' : detail,
          'count' => entities.size, 'can_fix' => can_fix && !entities.empty?, 'can_select' => !entities.empty?
        }
      end

      # Groepeer vlakken per vlak (zelfde richting en afstand) en zoek overlap tussen verschillende objecten.
      def zfighting(faces)
        buckets = Hash.new { |h, k| h[k] = [] }
        faces.each do |f, tr, path|
          pts = f.outer_loop.vertices.map { |v| v.position.transform(tr) }
          next if pts.size < 3
          n = f.normal.transform(tr)
          next if n.length.zero?
          n.normalize!
          dist = pts.first.to_a.zip(n.to_a).sum { |a, b| a * b }
          key = [n.x.round(3), n.y.round(3), n.z.round(3), to_mm(dist).round]
          bb = Geom::BoundingBox.new
          pts.each { |p| bb.add(p) }
          buckets[key] << [f, bb, path.first]
        end
        hits = []
        buckets.each_value do |list|
          next if list.size < 2 || list.size > MAX_GROUP
          list.combination(2) do |(fa, ba, oa), (fb, bbx, ob)|
            next if oa == ob # zelfde object: normale aangrenzende vlakken
            inter = ba.intersect(bbx)
            next if inter.empty?
            dims = [inter.width, inter.height, inter.depth].count { |v| to_mm(v) > 5 }
            hits << fa << fb if dims >= 2
          end
        end
        hits.uniq
      end

      def select(data)
        ents = (@found || {})[data['id']] || []
        parent = active_parent
        targets = ents.map do |f|
          next f if f.valid? && f.parent == parent
          top_level(f)
        end.compact.uniq
        selection.clear
        selection.add(targets)
        { 'selected' => targets.size }
      end

      # Hoogste groep/component in de huidige context die dit vlak bevat.
      def top_level(face)
        parent = active_parent
        ents = parent.is_a?(Sketchup::Model) ? parent.entities : parent.entities
        ents.find do |e|
          next false unless e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)
          contains?(e.definition, face)
        end
      end

      def contains?(defn, face, depth = 0)
        return false if depth > 12
        return true if face.parent == defn
        defn.entities.any? do |e|
          (e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)) && contains?(e.definition, face, depth + 1)
        end
      end

      def fix(data)
        raise UserError, 'Deze controle kan niet automatisch worden hersteld.' unless data['id'] == 'backside'
        faces = ((@found || {})['backside'] || []).select(&:valid?)
        operation('Vlakken omdraaien') do
          faces.each do |f|
            front = f.material
            back = f.back_material
            f.reverse!
            f.material = back
            f.back_material = front
          end
        end
        run({})
      end

      def purge(_data)
        before = counts
        operation('Model opschonen') do
          model.definitions.purge_unused
          model.materials.purge_unused
          model.layers.purge_unused if model.layers.respond_to?(:purge_unused)
          model.styles.purge_unused
        end
        after = counts
        { 'removed' => before.map { |k, v| [k, v - after[k]] }.to_h }
      end

      def counts
        { 'componenten' => model.definitions.size, 'materialen' => model.materials.size,
          'tags' => model.layers.size, 'stijlen' => model.styles.size }
      end
    end

    Dialog.on('check.run') { |d| Check.run(d) }
    Dialog.on('check.select') { |d| Check.select(d) }
    Dialog.on('check.fix') { |d| Check.fix(d) }
    Dialog.on('check.purge') { |d| Check.purge(d) }
  end
end
