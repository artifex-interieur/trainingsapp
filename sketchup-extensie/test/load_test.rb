# Laadt de hele extensie met een minimale nep-SketchUp om laadfouten te vangen:  ruby test/load_test.rb
require 'minitest/autorun'

$loaded = []
def file_loaded?(f) = $loaded.include?(f)
def file_loaded(f) = $loaded << f

module Sketchup
  class SelectionObserver; end
  class AppObserver; end
  class Selection
    def add_observer(_o) = true
    def remove_observer(_o) = true
  end
  class Model
    def selection = (@sel ||= Selection.new)
  end
  def self.active_model = (@m ||= Model.new)
  def self.platform = :platform_win
  def self.add_observer(_o) = true
  def self.register_extension(*) = true
end
class SketchupExtension
  attr_accessor :description, :version, :creator, :copyright
  def initialize(*) = nil
end
module UI
  class Command
    attr_accessor :tooltip, :status_bar_text, :small_icon, :large_icon
    def initialize(*, &b) = nil
  end
  class Toolbar
    def initialize(*) = nil
    def add_item(_) = nil
    def restore = nil
  end
  class Menu
    def add_submenu(_) = Menu.new
    def add_item(*) = nil
  end
  def self.menu(_) = Menu.new
end
$LOADED_FEATURES << 'sketchup.rb' << 'extensions.rb'

require_relative '../src/interieur_toolkit'
require_relative '../src/interieur_toolkit/main'

class LoadTest < Minitest::Test
  def test_all_panel_actions_exist
    handlers = InterieurToolkit::Dialog.instance_variable_get(:@handlers).keys
    js = File.read(File.join(__dir__, '../src/interieur_toolkit/ui/app.js'), encoding: 'UTF-8')
    used = js.scan(/(?:run|call)\('([a-z.]+)'/).flatten.uniq + js.scan(/action: '([a-z.]+)'/).flatten
    missing = used.uniq - handlers
    assert_empty missing, "Paneel roept acties aan die Ruby niet kent: #{missing.join(', ')}"
    assert handlers.size >= 50
  end

  def test_icons_exist
    %w[panel lamp check].each do |n|
      assert File.exist?(InterieurToolkit.icon(n)), n
    end
  end
end
