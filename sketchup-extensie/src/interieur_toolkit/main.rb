require 'sketchup.rb'
require 'json'

module InterieurToolkit
  ROOT = File.dirname(__FILE__)

  %w[util layout dialog lights light_tool tags variants sun scenes cabinets check materials observers].each do |f|
    require File.join(ROOT, f)
  end

  def self.icon(name)
    ext = Sketchup.platform == :platform_win ? 'svg' : 'png'
    File.join(ROOT, 'icons', "#{name}.#{ext}")
  end

  def self.command(title, tip, icon_name, &block)
    cmd = UI::Command.new(title, &block)
    cmd.tooltip = title
    cmd.status_bar_text = tip
    cmd.small_icon = cmd.large_icon = icon(icon_name)
    cmd
  end

  unless file_loaded?(__FILE__)
    panel = command('Interieur Toolkit', 'Paneel met licht, varianten, zon, scènes, tags, kasten, check en materialen.', 'panel') { Dialog.show }
    lamp  = command('Lamp plaatsen', 'Plaats het laatst gekozen lamptype door op een vlak te klikken.', 'lamp') { Lights.start_tool_last }
    check = command('Render-check', 'Controleer het model voordat je in Enscape rendert.', 'check') { Dialog.show('check') }

    menu = UI.menu('Extensions').add_submenu('Interieur Toolkit')
    menu.add_item(panel)
    menu.add_item(lamp)
    menu.add_item(check)

    toolbar = UI::Toolbar.new('Interieur Toolkit')
    toolbar.add_item(panel)
    toolbar.add_item(lamp)
    toolbar.add_item(check)
    toolbar.restore

    Observers.attach
    file_loaded(__FILE__)
  end
end
