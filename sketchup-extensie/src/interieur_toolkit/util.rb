require 'json'

module InterieurToolkit
  DICT = 'InterieurToolkit'.freeze

  # Fout die als nette melding in het paneel verschijnt (geen stacktrace).
  class UserError < StandardError; end

  module Util
    module_function

    def model
      Sketchup.active_model
    end

    def mm(value)
      value.to_f.mm
    end

    def to_mm(length)
      length.to_f.to_mm
    end

    # Eén ongedaan-maakstap voor alles in het blok.
    # Binnen een lopende operatie (bijv. scènes genereren) worden geneste aanroepen samengevoegd.
    OPERATION = { depth: 0 }

    def operation(name)
      return yield if OPERATION[:depth] > 0
      m = model
      m.start_operation(name, true)
      OPERATION[:depth] += 1
      begin
        result = yield
        OPERATION[:depth] -= 1
        m.commit_operation
        result
      rescue StandardError
        OPERATION[:depth] -= 1
        m.abort_operation
        raise
      end
    end

    def load_json(key, default)
      raw = model.get_attribute(DICT, key)
      raw ? JSON.parse(raw) : default
    rescue JSON::ParserError
      default
    end

    def save_json(key, value)
      model.set_attribute(DICT, key, JSON.generate(value))
    end

    # Loopt door alle entiteiten, ook binnen groepen en componenten.
    # Geeft per entiteit de wereldtransformatie en het pad van omliggende instanties.
    def walk(entities, transformation = Geom::Transformation.new, path = [], &block)
      entities.each do |e|
        yield e, transformation, path
        next unless e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)
        walk(e.definition.entities, transformation * e.transformation, path + [e], &block)
      end
    end

    # Alle Entities-verzamelingen in het model (wortel + definities), elk één keer.
    def each_entities
      yield model.entities
      model.definitions.each do |d|
        next if d.image?
        yield d.entities
      end
    end

    # Context waarin de gebruiker nu werkt (wortel of geopende groep).
    def active_parent
      path = model.active_path
      path && !path.empty? ? path.last.definition : model
    end

    def in_active_context?(entity)
      entity.valid? && entity.parent == active_parent
    end

    # Transformatie van lokale coördinaten in de geopende context naar wereld.
    def edit_transform
      model.edit_transform
    end

    def color_hex(color)
      format('#%02X%02X%02X', color.red, color.green, color.blue)
    end

    def material(name, hex = nil)
      mats = model.materials
      mat = mats[name]
      unless mat
        mat = mats.add(name)
        mat.color = color_from_hex(hex) if hex
      end
      mat
    end

    def color_from_hex(hex)
      h = hex.to_s.delete('#')
      raise UserError, "Ongeldige kleur: #{hex}" unless h =~ /\A\h{6}\z/
      Sketchup::Color.new(h[0, 2].to_i(16), h[2, 2].to_i(16), h[4, 2].to_i(16))
    end

    def find_material(name)
      return nil if name.nil? || name.to_s.empty?
      model.materials[name.to_s]
    end

    def unique_page_name(base)
      names = model.pages.map(&:name)
      return base unless names.include?(base)
      i = 2
      i += 1 while names.include?("#{base} (#{i})")
      "#{base} (#{i})"
    end

    def selection
      model.selection
    end

    # De actieve tag kan niet verborgen worden; zet dan eerst 'Untagged' actief.
    def set_visible(layer, visible)
      model.active_layer = model.layers[0] if !visible && model.active_layer == layer
      layer.visible = visible ? true : false
    end

    def material_names
      model.materials.map(&:name).sort_by(&:downcase)
    end
  end
end
