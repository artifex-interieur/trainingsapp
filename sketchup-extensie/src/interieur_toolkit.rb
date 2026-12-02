# Interieur Toolkit – SketchUp-extensie voor Enscape-workflows.
# Dit bestand registreert de extensie; de code staat in de map interieur_toolkit/.
require 'sketchup.rb'
require 'extensions.rb'

module InterieurToolkit
  VERSION = '1.0.0'.freeze

  unless file_loaded?(__FILE__)
    ext = SketchupExtension.new('Interieur Toolkit',
                                File.join(File.dirname(__FILE__), 'interieur_toolkit', 'main'))
    ext.description = 'Licht en spots, materiaalvarianten, zonnestand, scènes, tag-presets, ' \
                      'kasten en plinten, render-check en materiaalbibliotheek voor werken met Enscape.'
    ext.version     = VERSION
    ext.creator     = 'Artifex Interieur'
    ext.copyright   = '2026 Artifex Interieur'
    Sketchup.register_extension(ext, true)
    file_loaded(__FILE__)
  end
end
