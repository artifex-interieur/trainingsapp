module InterieurToolkit
  # Materiaalvarianten via "slots". Je geeft vlakken/objecten een slot (bijv. "Vloer", "Fronten"),
  # een variant zegt per slot welk materiaal erop moet. Omdat echte materialen worden gewisseld,
  # blijven de Enscape-instellingen (ruwheid, reliëf, zelfverlichting) per materiaal behouden.
  module Variants
    class << self
      include Util

      def slot_of(entity)
        entity.get_attribute(DICT, 'slot')
      end

      def paintable?(e)
        e.is_a?(Sketchup::Face) || e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)
      end

      def slot_entities(slot)
        found = []
        each_entities do |ents|
          ents.each { |e| found << e if paintable?(e) && slot_of(e) == slot }
        end
        found
      end

      def slots
        counts = Hash.new(0)
        current = {}
        each_entities do |ents|
          ents.each do |e|
            next unless paintable?(e)
            s = slot_of(e)
            next unless s
            counts[s] += 1
            current[s] ||= e.material && e.material.name
          end
        end
        (load_json('slots', []) | counts.keys).map do |s|
          { 'name' => s, 'count' => counts[s], 'material' => current[s] }
        end
      end

      def state
        {
          'slots' => slots,
          'variants' => load_json('variants', []),
          'materials' => material_names,
          'active' => model.get_attribute(DICT, 'active_variant')
        }
      end

      def assign_slot(data)
        slot = data['slot'].to_s.strip
        raise UserError, 'Geef het slot een naam, bijvoorbeeld "Vloer" of "Fronten keuken".' if slot.empty?
        ents = selection.select { |e| paintable?(e) }
        raise UserError, 'Selecteer vlakken, groepen of componenten.' if ents.empty?
        operation('Slot toewijzen') do
          ents.each { |e| e.set_attribute(DICT, 'slot', slot) }
          save_json('slots', load_json('slots', []) | [slot])
        end
        state
      end

      def clear_slot(_data)
        ents = selection.select { |e| paintable?(e) && slot_of(e) }
        operation('Slot verwijderen') { ents.each { |e| e.delete_attribute(DICT, 'slot') } }
        state
      end

      def remove_slot(data)
        slot = data['slot'].to_s
        operation('Slot opheffen') do
          slot_entities(slot).each { |e| e.delete_attribute(DICT, 'slot') }
          save_json('slots', load_json('slots', []) - [slot])
          vs = load_json('variants', [])
          vs.each { |v| v['map'].delete(slot) }
          save_json('variants', vs)
        end
        state
      end

      def select_slot(data)
        parent = active_parent
        ents = slot_entities(data['slot'].to_s).select { |e| e.parent == parent }
        selection.clear
        selection.add(ents)
        { 'selected' => ents.size }
      end

      def save_variant(data)
        name = data['name'].to_s.strip
        raise UserError, 'Geef de variant een naam.' if name.empty?
        map = data['map'] || capture_map
        operation('Variant opslaan') do
          vs = load_json('variants', [])
          idx = vs.index { |v| v['name'] == (data['original'] || name) }
          entry = { 'name' => name, 'map' => map }
          idx ? vs[idx] = entry : vs << entry
          save_json('variants', vs)
        end
        state
      end

      def capture_map
        slots.each_with_object({}) { |s, h| h[s['name']] = s['material'] if s['material'] }
      end

      def delete_variant(data)
        operation('Variant verwijderen') do
          save_json('variants', load_json('variants', []).reject { |v| v['name'] == data['name'] })
        end
        state
      end

      def apply_variant(data)
        v = load_json('variants', []).find { |x| x['name'] == data['name'] }
        raise UserError, 'Deze variant bestaat niet meer.' unless v
        missing = []
        changed = 0
        operation("Variant \"#{v['name']}\"") do
          v['map'].each do |slot, mat_name|
            next if mat_name.nil? || mat_name.empty?
            mat = model.materials[mat_name]
            unless mat
              missing << mat_name
              next
            end
            slot_entities(slot).each do |e|
              e.material = mat
              changed += 1
            end
          end
          model.set_attribute(DICT, 'active_variant', v['name'])
        end
        state.merge('changed' => changed, 'missing' => missing)
      end
    end

    Dialog.on('variants.state') { |_d| Variants.state }
    Dialog.on('variants.assign') { |d| Variants.assign_slot(d) }
    Dialog.on('variants.clear') { |d| Variants.clear_slot(d) }
    Dialog.on('variants.removeslot') { |d| Variants.remove_slot(d) }
    Dialog.on('variants.selectslot') { |d| Variants.select_slot(d) }
    Dialog.on('variants.save') { |d| Variants.save_variant(d) }
    Dialog.on('variants.delete') { |d| Variants.delete_variant(d) }
    Dialog.on('variants.apply') { |d| Variants.apply_variant(d) }
  end
end
