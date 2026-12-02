module InterieurToolkit
  # Opgeslagen combinaties van zichtbare tags. Gebruikt voor tag-presets en lichtscènes
  # (lichtscènes onthouden alleen de tags die met "Licht – " beginnen).
  module Presets
    class << self
      include Util

      def list(key)
        load_json(key, []).map { |p| { 'name' => p['name'], 'count' => p['states'].size } }
      end

      def save(key, name, prefix = nil)
        name = name.to_s.strip
        raise UserError, 'Geef de preset een naam.' if name.empty?
        states = {}
        model.layers.each do |l|
          next if l == model.layers[0]
          next if prefix && !l.name.start_with?(prefix)
          states[l.name] = l.visible?
        end
        raise UserError, 'Er zijn nog geen lichtgroepen om op te slaan.' if prefix && states.empty?
        operation('Preset opslaan') do
          all = load_json(key, []).reject { |p| p['name'] == name }
          all << { 'name' => name, 'states' => states }
          save_json(key, all)
        end
        list(key)
      end

      def apply(key, name)
        preset = load_json(key, []).find { |p| p['name'] == name }
        raise UserError, "Preset \"#{name}\" bestaat niet meer." unless preset
        missing = []
        operation("Preset \"#{name}\"") do
          preset['states'].each do |layer_name, visible|
            layer = model.layers[layer_name]
            if layer
              set_visible(layer, visible)
            else
              missing << layer_name
            end
          end
        end
        { 'applied' => name, 'missing' => missing }
      end

      def delete(key, name)
        operation('Preset verwijderen') do
          save_json(key, load_json(key, []).reject { |p| p['name'] == name })
        end
        list(key)
      end
    end
  end

  module Tags
    class << self
      include Util

      def state
        default = model.layers[0]
        layers = model.layers.reject { |l| l == default }.map do |l|
          { 'name' => l.name, 'visible' => l.visible?, 'light' => l.name.start_with?(Lights::CIRCUIT_PREFIX) }
        end
        { 'tags' => layers.sort_by { |l| l['name'].downcase }, 'presets' => Presets.list('tag_presets') }
      end

      def toggle(data)
        layer = model.layers[data['name'].to_s]
        raise UserError, 'Deze tag bestaat niet meer.' unless layer
        operation('Tag aan/uit') { set_visible(layer, data['visible']) }
        state
      end

      def show_all(_data)
        operation('Alle tags tonen') { model.layers.each { |l| l.visible = true } }
        state
      end

      def assign(data)
        name = data['name'].to_s.strip
        raise UserError, 'Geef de tag een naam.' if name.empty?
        sel = selection.to_a.select { |e| e.respond_to?(:layer=) && !e.is_a?(Sketchup::Edge) && !e.is_a?(Sketchup::Face) }
        sel = selection.to_a if sel.empty?
        raise UserError, 'Selecteer eerst objecten (bij voorkeur groepen of componenten).' if sel.empty?
        operation('Tag toewijzen') do
          layer = model.layers[name] || model.layers.add(name)
          sel.each { |e| e.layer = layer }
        end
        state
      end
    end

    Dialog.on('tags.state') { |_d| Tags.state }
    Dialog.on('tags.toggle') { |d| Tags.toggle(d) }
    Dialog.on('tags.showall') { |d| Tags.show_all(d) }
    Dialog.on('tags.assign') { |d| Tags.assign(d) }
    Dialog.on('tags.preset.save') { |d| Presets.save('tag_presets', d['name']); Tags.state }
    Dialog.on('tags.preset.apply') { |d| Presets.apply('tag_presets', d['name']); Tags.state }
    Dialog.on('tags.preset.delete') { |d| Presets.delete('tag_presets', d['name']); Tags.state }
  end
end
